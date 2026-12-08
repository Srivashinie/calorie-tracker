"use client";

import { useState, useTransition } from "react";
import { copyMeal } from "@/app/food-actions";
import { MEAL_LABELS, type Meal } from "@/lib/totals";

/** Shown on an empty meal when the day before had entries for it. */
export function CopyMealButton({
  fromDate,
  toDate,
  meal,
  fromLabel,
  count,
  kcal,
}: {
  fromDate: string;
  toDate: string;
  meal: Meal;
  /** dayLabel of fromDate: "Yesterday" or e.g. "Mon, Dec 1". */
  fromLabel: string;
  count: number;
  kcal: number;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="border-t border-zinc-200 px-4 py-2 dark:border-zinc-800">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await copyMeal({ fromDate, toDate, meal });
            if (!result.ok) setError(result.message);
          })
        }
        className="text-sm text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline disabled:opacity-50 dark:hover:text-zinc-100"
      >
        {pending
          ? "Copying…"
          : `Copy ${fromLabel === "Yesterday" ? "yesterday" : fromLabel}'s ${MEAL_LABELS[meal].toLowerCase()} (${count} item${count === 1 ? "" : "s"} · ${Math.round(kcal)} kcal)`}
      </button>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
