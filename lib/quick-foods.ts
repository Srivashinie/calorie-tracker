/**
 * Pure helpers for one-tap logging: recent foods (deduplicated) and favourites.
 * No server imports, so Vitest can load it.
 */

export type EntrySource = "manual" | "ai" | "table";

/** A food that can be logged again as-is (from a past entry or a favourite). */
export interface QuickFood {
  name: string;
  quantity: number | null;
  unit: string | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: EntrySource;
}

/** A row of public.favorite_foods. */
export interface FavoriteFood extends QuickFood {
  id: string;
}

/** Case-insensitive name key, matching favorite_foods.name_key (lower(btrim(name))). */
export const nameKey = (name: string) => name.trim().toLowerCase();

/** Same food = same name (any case), same amount and same unit. */
export function foodKey(f: Pick<QuickFood, "name" | "quantity" | "unit">): string {
  const qty = f.quantity == null ? "" : String(Number(f.quantity));
  return `${nameKey(f.name)}|${qty}|${(f.unit ?? "").trim().toLowerCase()}`;
}

/** Numeric columns can arrive as strings; normalise a row to plain numbers. */
export function toQuickFood<T extends QuickFood>(row: T): T {
  return {
    ...row,
    quantity: row.quantity == null ? null : Number(row.quantity),
    kcal: Number(row.kcal),
    protein_g: Number(row.protein_g),
    carbs_g: Number(row.carbs_g),
    fat_g: Number(row.fat_g),
  };
}

export const RECENT_LIMIT = 12;

/**
 * Distinct recent foods, newest first. `rows` must already be newest first; the newest copy of each food wins.
 * Foods whose name is a favourite are left out (they're listed with the favourites).
 */
export function recentFoods(rows: QuickFood[], favorites: Pick<QuickFood, "name">[], limit = RECENT_LIMIT): QuickFood[] {
  const favNames = new Set(favorites.map((f) => nameKey(f.name)));
  const seen = new Set<string>();
  const out: QuickFood[] = [];
  for (const row of rows) {
    if (out.length >= limit) break;
    if (favNames.has(nameKey(row.name))) continue;
    const key = foodKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(toQuickFood(row));
  }
  return out;
}

/** "250 g" / "2 slice" / "" for display. */
export function amountLabel(f: Pick<QuickFood, "quantity" | "unit">): string {
  if (f.quantity == null) return f.unit ?? "";
  return `${Number(f.quantity)}${f.unit ? ` ${f.unit}` : ""}`;
}
