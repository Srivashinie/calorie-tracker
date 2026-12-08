"use client";

import { useState, useTransition } from "react";
import { relogFood, removeFavorite } from "@/app/food-actions";
import { amountLabel, foodKey, type FavoriteFood, type QuickFood } from "@/lib/quick-foods";
import { MEAL_LABELS, type Meal } from "@/lib/totals";

/** "Recent" tab: favourites first, then recent foods. Tapping a row logs it to the selected meal. */
export function QuickAdd({
  entryDate,
  meal,
  favorites,
  recent,
}: {
  entryDate: string;
  meal: Meal;
  favorites: FavoriteFood[];
  recent: QuickFood[];
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [, startTransition] = useTransition();

  function add(food: QuickFood, key: string) {
    setBusyKey(key);
    setMessage(null);
    startTransition(async () => {
      const result = await relogFood({ entryDate, meal, food });
      setBusyKey(null);
      setMessage(
        result.ok
          ? { ok: true, text: `✓ Added ${food.name} (${Math.round(food.kcal)} kcal) to ${MEAL_LABELS[meal]}` }
          : { ok: false, text: result.message },
      );
    });
  }

  if (favorites.length === 0 && recent.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-zinc-500">
        Foods you log will show up here. Tap ☆ on any logged food to make it a favourite.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
      {favorites.length > 0 && (
        <FoodList title="Favourites">
          {favorites.map((f) => (
            <FoodRow key={f.id} food={f} busy={busyKey === `fav:${f.id}`} onAdd={() => add(f, `fav:${f.id}`)}>
              <RemoveFavoriteButton id={f.id} name={f.name} />
            </FoodRow>
          ))}
        </FoodList>
      )}
      {recent.length > 0 && (
        <FoodList title="Recent">
          {recent.map((f) => {
            const key = `recent:${foodKey(f)}`;
            return <FoodRow key={key} food={f} busy={busyKey === key} onAdd={() => add(f, key)} />;
          })}
        </FoodList>
      )}
    </div>
  );
}

function FoodList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium uppercase tracking-wide text-zinc-500">{title}</h3>
      <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-900 dark:border-zinc-800">
        {children}
      </ul>
    </div>
  );
}

function FoodRow({
  food,
  busy,
  onAdd,
  children,
}: {
  food: QuickFood;
  busy: boolean;
  onAdd: () => void;
  children?: React.ReactNode;
}) {
  const amount = amountLabel(food);
  return (
    <li className="flex items-center">
      <button
        type="button"
        onClick={onAdd}
        disabled={busy}
        className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left hover:bg-zinc-50 disabled:opacity-50 dark:hover:bg-zinc-900"
        aria-label={`Add ${food.name}${amount ? `, ${amount}` : ""}, ${Math.round(food.kcal)} kcal`}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate">
            {food.name}
            {amount && <span className="text-zinc-500"> · {amount}</span>}
          </span>
          <span className="block text-xs tabular-nums text-zinc-500">
            P {Math.round(food.protein_g)} · C {Math.round(food.carbs_g)} · F {Math.round(food.fat_g)}
          </span>
        </span>
        <span className="tabular-nums">{busy ? "…" : Math.round(food.kcal)}</span>
        <span className="text-lg leading-none text-zinc-400" aria-hidden="true">+</span>
      </button>
      {children}
    </li>
  );
}

function RemoveFavoriteButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Remove ${name} from favourites`}
      title="Remove from favourites"
      onClick={() =>
        startTransition(async () => {
          const result = await removeFavorite(id);
          if (!result.ok) alert(result.message);
        })
      }
      className="mr-1 rounded-md px-2 py-1 text-amber-500 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-900"
    >
      {pending ? "…" : "★"}
    </button>
  );
}
