import { createClient } from "./supabase/server";
import type { FoodEntry } from "./totals";

/**
 * The signed-in user's food entries for one local date, oldest first.
 * RLS limits the query to the user's own rows. Reads cookies → render inside <Suspense>.
 */
export async function getEntries(entryDate: string): Promise<FoodEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("food_entries")
    .select("*")
    .eq("entry_date", entryDate)
    .order("created_at", { ascending: true })
    .returns<FoodEntry[]>();
  if (error) throw new Error(`Failed to load food entries: ${error.message}`);
  return data ?? [];
}
