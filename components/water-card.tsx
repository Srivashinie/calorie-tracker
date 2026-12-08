"use client";

import { useState, useTransition, type FormEvent } from "react";
import { addWater, setWaterGoal, undoLastWater } from "@/app/activity-actions";
import { WATER_PRESETS, displayWater, toMl, type WaterProgress, type WaterUnit } from "@/lib/activity";

const input =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-1.5 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";

/** Water for the viewed day: progress bar, quick-add buttons, Undo last, and an editable daily goal. */
export function WaterCard({ date, progress, unit, adds }: { date: string; progress: WaterProgress; unit: WaterUnit; adds: number }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editingGoal, setEditingGoal] = useState(false);

  const fmt = (ml: number) => displayWater(ml, unit).toLocaleString("en-US");
  const run = (action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message ?? "Something went wrong.");
      else after?.();
    });
  };

  function saveGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = String(new FormData(e.currentTarget).get("goal") ?? "").trim().replace(",", ".");
    const amount = Number(raw);
    if (raw === "" || !Number.isFinite(amount)) {
      setError("Please enter a goal.");
      return;
    }
    run(() => setWaterGoal(toMl(amount, unit)), () => setEditingGoal(false));
  }

  return (
    <section className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-baseline justify-between">
        <h2 className="font-medium">Water</h2>
        <span className="text-sm tabular-nums text-zinc-500">
          <span className={progress.reached ? "font-medium text-sky-600 dark:text-sky-400" : "font-medium text-zinc-900 dark:text-zinc-100"}>
            {fmt(progress.ml)}
          </span>{" "}
          / {fmt(progress.goalMl)} {unit}
          {progress.reached && " ✓"}
        </span>
      </div>

      <div
        className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
        role="progressbar"
        aria-label="Water"
        aria-valuemin={0}
        aria-valuemax={progress.goalMl}
        aria-valuenow={progress.ml}
      >
        <div className="h-full rounded-full bg-sky-500 transition-[width] duration-500" style={{ width: `${progress.fraction * 100}%` }} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {WATER_PRESETS[unit].map((amount) => (
          <button
            key={amount}
            type="button"
            disabled={pending}
            onClick={() => run(() => addWater({ date, ml: toMl(amount, unit) }))}
            className="rounded-lg border border-sky-300 px-3 py-1.5 text-sm font-medium text-sky-700 hover:bg-sky-50 disabled:opacity-50 dark:border-sky-800 dark:text-sky-300 dark:hover:bg-sky-950"
          >
            +{amount} {unit}
          </button>
        ))}
        <button
          type="button"
          disabled={pending || adds === 0}
          onClick={() => run(() => undoLastWater(date))}
          className="rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-900"
        >
          Undo last
        </button>
        <button
          type="button"
          onClick={() => { setEditingGoal((v) => !v); setError(null); }}
          className="ml-auto rounded-lg px-2 py-1.5 text-xs text-zinc-500 underline-offset-2 hover:underline"
          aria-expanded={editingGoal}
        >
          {editingGoal ? "Cancel" : "Change goal"}
        </button>
      </div>

      {editingGoal && (
        <form onSubmit={saveGoal} className="flex items-center gap-2">
          <label className="flex flex-1 items-center gap-2 text-sm">
            <span className="shrink-0 text-zinc-500">Daily goal</span>
            <input name="goal" inputMode="decimal" required defaultValue={displayWater(progress.goalMl, unit)} aria-label={`Daily water goal in ${unit}`} className={input} />
            <span className="text-zinc-500">{unit}</span>
          </label>
          <button type="submit" disabled={pending}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
            Save
          </button>
        </form>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
