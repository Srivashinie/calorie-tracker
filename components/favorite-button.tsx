"use client";

import { useTransition } from "react";
import { addFavorite, removeFavorite } from "@/app/food-actions";

/** ☆ / ★ toggle on a logged entry. `favoriteId` is the matching favourite (same name), if any. */
export function FavoriteButton({ entryId, favoriteId, name }: { entryId: string; favoriteId: string | null; name: string }) {
  const [pending, startTransition] = useTransition();
  const isFavorite = favoriteId !== null;

  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={isFavorite}
      aria-label={isFavorite ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
      title={isFavorite ? "Remove from favourites" : "Add to favourites"}
      onClick={() =>
        startTransition(async () => {
          const result = isFavorite ? await removeFavorite(favoriteId) : await addFavorite(entryId);
          if (!result.ok) alert(result.message);
        })
      }
      className={`rounded-md p-1.5 leading-none hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-900 ${
        isFavorite ? "text-amber-500" : "text-zinc-400 hover:text-amber-500"
      }`}
    >
      {pending ? "…" : isFavorite ? "★" : "☆"}
    </button>
  );
}
