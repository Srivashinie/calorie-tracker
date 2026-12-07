"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { deleteWeightLog, logWeight } from "@/app/progress/weight-actions";
import { dayLabel } from "@/lib/dates";
import { displayWeight, type WeightLog, type WeightUnit } from "@/lib/progress";

const input =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";

/** Log a weigh-in (one per day; the same day again replaces it) and list the most recent ones. */
export function WeightForm({ today, unit, recent }: { today: string; unit: WeightUnit; recent: WeightLog[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const weightRef = useRef<HTMLInputElement>(null);

  // onSubmit (not a form action) so the typed weight stays in the box if saving fails.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const date = String(form.get("date") ?? "");
    const raw = String(form.get("weight") ?? "").trim().replace(",", ".");
    const weight = raw === "" ? NaN : Number(raw);
    if (!Number.isFinite(weight)) {
      setError("Please enter your weight.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await logWeight({ date, weight, unit });
      if (!result.ok) setError(result.message);
      else if (weightRef.current) weightRef.current.value = "";
    });
  }

  return (
    <section className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-medium">Log weight</h2>
      <form onSubmit={submit} className="grid grid-cols-[1fr_1fr_auto] gap-2">
        <input name="date" type="date" required defaultValue={today} max={today} aria-label="Date" className={input} />
        <div className="relative">
          <input ref={weightRef} name="weight" required inputMode="decimal" placeholder="Weight" aria-label={`Weight in ${unit}`}
            className={`${input} pr-9`} />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">{unit}</span>
        </div>
        <button type="submit" disabled={pending}
          className="rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
          {pending ? "Saving…" : "Save"}
        </button>
      </form>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-zinc-500">One weigh-in per day: saving the same date again replaces it.</p>

      {recent.length > 0 && (
        <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-900">
          {recent.map((w) => (
            <li key={w.id} className="flex items-center justify-between py-1.5">
              <span className="text-zinc-500">{dayLabel(w.log_date, today)}</span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums">{displayWeight(w.weight_kg, unit)} {unit}</span>
                <DeleteWeightButton id={w.id} label={dayLabel(w.log_date, today)} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DeleteWeightButton({ id, label }: { id: string; label: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Delete weigh-in for ${label}`}
      title="Delete"
      onClick={() =>
        startTransition(async () => {
          const result = await deleteWeightLog(id);
          if (!result.ok) alert(result.message);
        })
      }
      className="rounded-md px-1.5 py-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 disabled:opacity-40 dark:hover:bg-zinc-900"
    >
      {pending ? "…" : "✕"}
    </button>
  );
}
