import { nameKey } from "@/lib/quick-foods";
import { MEAL_LABELS, type FoodEntry, type Meal, type Totals } from "@/lib/totals";
import { CopyMealButton } from "./copy-meal-button";
import { DeleteEntryButton } from "./delete-entry-button";
import { FavoriteButton } from "./favorite-button";

export interface CopyOffer {
  fromDate: string;
  toDate: string;
  fromLabel: string;
  count: number;
  kcal: number;
}

/**
 * One meal's entries with a kcal subtotal, a favourite star and a delete button per entry.
 * `favoriteIds` maps a favourite's name key to its id. `copy` offers to copy the day before's meal when this one is empty.
 */
export function MealSection({
  meal,
  entries,
  totals,
  favoriteIds,
  copy,
}: {
  meal: Meal;
  entries: FoodEntry[];
  totals: Totals;
  favoriteIds: Record<string, string>;
  copy: CopyOffer | null;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 dark:border-zinc-800">
      <header className="flex items-center justify-between px-4 py-2.5">
        <h2 className="font-medium">{MEAL_LABELS[meal]}</h2>
        <span className="text-sm tabular-nums text-zinc-500">{Math.round(totals.kcal)} kcal</span>
      </header>
      {entries.length > 0 && (
        <ul className="divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate">
                  {e.name}
                  {e.quantity != null && (
                    <span className="text-zinc-500"> · {Number(e.quantity)}{e.unit ? ` ${e.unit}` : ""}</span>
                  )}
                </div>
                <div className="text-xs tabular-nums text-zinc-500">
                  P {Math.round(Number(e.protein_g))} · C {Math.round(Number(e.carbs_g))} · F{" "}
                  {Math.round(Number(e.fat_g))}
                </div>
              </div>
              <span className="tabular-nums">{Math.round(Number(e.kcal))}</span>
              <span className="flex items-center">
                <FavoriteButton entryId={e.id} favoriteId={favoriteIds[nameKey(e.name)] ?? null} name={e.name} />
                <DeleteEntryButton id={e.id} name={e.name} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {entries.length === 0 && copy && copy.count > 0 && <CopyMealButton meal={meal} {...copy} />}
    </section>
  );
}
