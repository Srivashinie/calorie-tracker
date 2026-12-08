"use client";

import { useRef, useState, useTransition } from "react";
import { addFoodEntry } from "@/app/food-actions";
import type { FavoriteFood, QuickFood } from "@/lib/quick-foods";
import { MEALS, MEAL_LABELS, type Meal } from "@/lib/totals";
import { QuickAdd } from "./quick-add";
import { SmartAdd } from "./smart-add";

const input =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";

type Mode = "describe" | "recent" | "manual";

const MODE_LABELS: Record<Mode, string> = { describe: "Describe it", recent: "Recent", manual: "Manual" };

/** Add-food card: meal tabs + "Describe it" (AI) / "Recent" (favourites + recent foods) / "Manual" modes. */
export function AddFoodForm({
  entryDate,
  defaultMeal,
  favorites,
  recent,
}: {
  entryDate: string;
  defaultMeal: Meal;
  favorites: FavoriteFood[];
  recent: QuickFood[];
}) {
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  const [mode, setMode] = useState<Mode>("describe");
  const [notice, setNotice] = useState<string | null>(null);

  const tab = (active: boolean) =>
    `rounded-md py-1.5 ${active ? "bg-white font-medium shadow-sm dark:bg-zinc-700" : "text-zinc-500"}`;

  return (
    <section className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">Add food</h2>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1 text-xs dark:bg-zinc-900" role="tablist" aria-label="Entry mode">
          {(["describe", "recent", "manual"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m}
              onClick={() => { setMode(m); setNotice(null); }} className={`${tab(mode === m)} px-2.5`}>
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-900" role="radiogroup" aria-label="Meal">
        {MEALS.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={meal === m} onClick={() => setMeal(m)} className={tab(meal === m)}>
            {MEAL_LABELS[m]}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {notice}
        </p>
      )}

      {mode === "describe" && (
        <SmartAdd entryDate={entryDate} meal={meal}
          onFallback={(message) => { setNotice(message || null); setMode("manual"); }} />
      )}
      {mode === "recent" && <QuickAdd entryDate={entryDate} meal={meal} favorites={favorites} recent={recent} />}
      {mode === "manual" && <ManualEntry entryDate={entryDate} meal={meal} />}
    </section>
  );
}

/** Empty → undefined, otherwise a number (NaN if not numeric, which Zod rejects). */
function num(fd: FormData, key: string): number | undefined {
  const v = String(fd.get(key) ?? "").trim();
  return v === "" ? undefined : Number(v);
}

function ManualEntry({ entryDate, meal }: { entryDate: string; meal: Meal }) {
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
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
    <form ref={formRef} action={submit} className="space-y-3">
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <input ref={nameRef} name="name" required maxLength={200} placeholder="Food, e.g. Banana" aria-label="Food name" className={input} />
        <input name="kcal" required inputMode="decimal" placeholder="kcal" aria-label="Calories" className={input} />
      </div>

      <details>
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
