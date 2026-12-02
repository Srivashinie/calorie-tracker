"use client";

import { useRef, useState, useTransition } from "react";
import { addFoodEntry } from "@/app/food-actions";
import { MEALS, MEAL_LABELS, type Meal } from "@/lib/totals";

const input =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";

/** Empty → undefined, otherwise a number (NaN if not numeric, which Zod rejects). */
function num(fd: FormData, key: string): number | undefined {
  const v = String(fd.get(key) ?? "").trim();
  return v === "" ? undefined : Number(v);
}

/** Manual food entry. Phase 5 adds natural-language (AI) parsing on top. */
export function AddFoodForm({ entryDate, defaultMeal }: { entryDate: string; defaultMeal: Meal }) {
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(fd: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await addFoodEntry({
        entryDate,
        meal,
        name: String(fd.get("name") ?? ""),
        kcal: num(fd, "kcal") as number,
        proteinG: num(fd, "protein"),
        carbsG: num(fd, "carbs"),
        fatG: num(fd, "fat"),
        quantity: num(fd, "quantity"),
        unit: String(fd.get("unit") ?? "") || undefined,
      });
      if (result.ok) {
        formRef.current?.reset();
        nameRef.current?.focus();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <form ref={formRef} action={submit} className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-medium">Add food</h2>

      <div className="grid grid-cols-4 gap-1 rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-900" role="radiogroup" aria-label="Meal">
        {MEALS.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={meal === m} onClick={() => setMeal(m)}
            className={`rounded-md py-1.5 ${meal === m ? "bg-white font-medium shadow-sm dark:bg-zinc-700" : "text-zinc-500"}`}>
            {MEAL_LABELS[m]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <input ref={nameRef} name="name" required maxLength={200} placeholder="Food, e.g. Banana" aria-label="Food name" className={input} />
        <input name="kcal" required inputMode="decimal" placeholder="kcal" aria-label="Calories" className={input} />
      </div>

      <details className="group">
        <summary className="cursor-pointer select-none text-sm text-zinc-500">Macros &amp; amount (optional)</summary>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <input name="protein" inputMode="decimal" placeholder="Protein g" aria-label="Protein grams" className={input} />
          <input name="carbs" inputMode="decimal" placeholder="Carbs g" aria-label="Carbs grams" className={input} />
          <input name="fat" inputMode="decimal" placeholder="Fat g" aria-label="Fat grams" className={input} />
          <input name="quantity" inputMode="decimal" placeholder="Amount" aria-label="Amount" className={input} />
          <input name="unit" maxLength={30} placeholder="Unit, e.g. g, cup" aria-label="Unit" className={`${input} col-span-2`} />
        </div>
      </details>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={pending}
        className="w-full rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
        {pending ? "Adding…" : `Add to ${MEAL_LABELS[meal]}`}
      </button>
    </form>
  );
}
