/** Pure helpers for food entries: types, grouping and daily totals. */

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

/** A row of public.food_entries. */
export interface FoodEntry {
  id: string;
  entry_date: string;
  meal: Meal;
  raw_text: string | null;
  name: string;
  quantity: number | null;
  unit: string | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: "manual" | "ai" | "table";
  created_at: string;
}

export interface Totals {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Sum of calories and macros. Number() guards against numeric columns arriving as strings. */
export function sumTotals(entries: Pick<FoodEntry, "kcal" | "protein_g" | "carbs_g" | "fat_g">[]): Totals {
  const t = entries.reduce(
    (acc, e) => ({
      kcal: acc.kcal + Number(e.kcal),
      proteinG: acc.proteinG + Number(e.protein_g),
      carbsG: acc.carbsG + Number(e.carbs_g),
      fatG: acc.fatG + Number(e.fat_g),
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
  return { kcal: round1(t.kcal), proteinG: round1(t.proteinG), carbsG: round1(t.carbsG), fatG: round1(t.fatG) };
}

/** Entries grouped by meal, in display order, each with its own totals. */
export function groupByMeal<E extends Pick<FoodEntry, "meal" | "kcal" | "protein_g" | "carbs_g" | "fat_g">>(
  entries: E[],
): { meal: Meal; entries: E[]; totals: Totals }[] {
  return MEALS.map((meal) => {
    const items = entries.filter((e) => e.meal === meal);
    return { meal, entries: items, totals: sumTotals(items) };
  });
}

/** Remaining = target − eaten (negative when over). Rounded to whole units. */
export function remaining(target: number, eaten: number): number {
  return Math.round(target - eaten);
}

/** Suggested meal for "now", by local hour. */
export function mealForHour(hour: number): Meal {
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}
