"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { addExercise, deleteExercise } from "@/app/activity-actions";
import { EXERCISE_CREDIT_SHARE, totalBurned, type ExerciseEntry } from "@/lib/activity";

const input =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";

/** Empty → undefined, otherwise a number (NaN if not numeric, which Zod rejects). */
function num(fd: FormData, key: string): number | undefined {
  const v = String(fd.get(key) ?? "").trim().replace(",", ".");
  return v === "" ? undefined : Number(v);
}

/** Exercise for the viewed day: add an activity (name, optional minutes, kcal burned) and the list with delete. */
export function ExerciseCard({ date, entries }: { date: string; entries: ExerciseEntry[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const burned = totalBurned(entries);

  // onSubmit (not a form action) so the typed values stay if saving fails.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await addExercise({
        date,
        name: String(fd.get("name") ?? ""),
        minutes: num(fd, "minutes"),
        kcal: num(fd, "kcal") as number,
      });
      if (result.ok) formRef.current?.reset();
      else setError(result.message);
    });
  }

  return (
    <section className="rounded-xl border border-zinc-200 dark:border-zinc-800">
      <header className="flex items-baseline justify-between px-4 pt-3">
        <h2 className="font-medium">Exercise</h2>
        <span className="text-sm tabular-nums text-zinc-500">{burned.toLocaleString("en-US")} kcal burned</span>
      </header>

      {entries.length > 0 && (
        <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1 truncate">
                {e.name}
                {e.minutes != null && <span className="text-zinc-500"> · {e.minutes} min</span>}
              </div>
              <span className="tabular-nums">{Math.round(Number(e.kcal))}</span>
              <DeleteExerciseButton id={e.id} name={e.name} />
            </li>
          ))}
        </ul>
      )}

      <form ref={formRef} onSubmit={submit} className="space-y-2 p-4">
        <div className="grid grid-cols-[1fr_5rem_5.5rem] gap-2">
          <input name="name" required maxLength={100} placeholder="Activity, e.g. Walk" aria-label="Activity" className={input} />
          <input name="minutes" inputMode="numeric" placeholder="min" aria-label="Minutes (optional)" className={input} />
          <input name="kcal" required inputMode="decimal" placeholder="kcal" aria-label="Calories burned" className={input} />
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={pending}
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium disabled:opacity-50 dark:border-zinc-700">
          {pending ? "Adding…" : "Add activity"}
        </button>
        {EXERCISE_CREDIT_SHARE === 0 && (
          <p className="text-xs text-zinc-500">Recorded only: exercise doesn&apos;t change your calorie budget.</p>
        )}
      </form>
    </section>
  );
}

function DeleteExerciseButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Delete ${name}`}
      title="Delete"
      onClick={() =>
        startTransition(async () => {
          const result = await deleteExercise(id);
          if (!result.ok) alert(result.message);
        })
      }
      className="rounded-md px-1.5 py-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 disabled:opacity-40 dark:hover:bg-zinc-900"
    >
      {pending ? "…" : "✕"}
    </button>
  );
}
