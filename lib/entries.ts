import type { ExerciseEntry, WaterLog } from "./activity";
import { createClient } from "./supabase/server";
import { toQuickFood, type FavoriteFood, type QuickFood } from "./quick-foods";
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

/** Re-loggable columns of the user's entries since a local date, newest first (input for recentFoods). */
export async function getRecentFoodRows(since: string, limit = 300): Promise<QuickFood[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("food_entries")
    .select("name, quantity, unit, kcal, protein_g, carbs_g, fat_g, source")
    .gte("entry_date", since)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<QuickFood[]>();
  if (error) throw new Error(`Failed to load recent foods: ${error.message}`);
  return data ?? [];
}

/** The user's favourite foods, A–Z. */
export async function getFavorites(): Promise<FavoriteFood[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("favorite_foods")
    .select("id, name, quantity, unit, kcal, protein_g, carbs_g, fat_g, source")
    .order("name_key")
    .returns<FavoriteFood[]>();
  if (error) {
    const hint = error.code === "PGRST205" || error.code === "42501" ? " (has migration 0006 been run?)" : "";
    throw new Error(`Failed to load favourites: ${error.message}${hint}`);
  }
  return (data ?? []).map(toQuickFood);
}

const migrationHint = (code: string | undefined) =>
  code === "PGRST205" || code === "42501" ? " (has migration 0007 been run?)" : "";

/** The user's water adds for one local date, oldest first. */
export async function getWaterLogs(logDate: string): Promise<WaterLog[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("water_logs")
    .select("id, log_date, ml, created_at")
    .eq("log_date", logDate)
    .order("created_at")
    .returns<WaterLog[]>();
  if (error) throw new Error(`Failed to load water: ${error.message}${migrationHint(error.code)}`);
  return data ?? [];
}

/** The user's exercise entries for one local date, oldest first. */
export async function getExerciseEntries(entryDate: string): Promise<ExerciseEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercise_entries")
    .select("id, entry_date, name, minutes, kcal, created_at")
    .eq("entry_date", entryDate)
    .order("created_at")
    .returns<ExerciseEntry[]>();
  if (error) throw new Error(`Failed to load exercise: ${error.message}${migrationHint(error.code)}`);
  return data ?? [];
}
