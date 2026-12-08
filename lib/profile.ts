import type { ActivityLevel, Goal, Sex } from "./nutrition";
import { createClient } from "./supabase/server";

/** A row of public.profiles (snake_case, as returned by Supabase). */
export interface Profile {
  id: string;
  display_name: string | null;
  sex: Sex;
  birth_date: string;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  goal: Goal;
  goal_rate_kg_per_week: number;
  target_kcal: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  unit_system: "metric" | "imperial";
  timezone: string;
  /** Daily water goal (migration 0007). */
  water_goal_ml: number;
  created_at: string;
  updated_at: string;
}

/**
 * The signed-in user's profile, or null if onboarding isn't done yet.
 * Reads cookies, so callers must render inside <Suspense>.
 */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("*").maybeSingle<Profile>();
  if (error) {
    // 42501 = missing table privileges; PGRST205 = table doesn't exist.
    const hint =
      error.code === "42501" || error.code === "PGRST205"
        ? " (have all SQL migrations in supabase/migrations been run?)"
        : "";
    throw new Error(`Failed to load profile: ${error.message}${hint}`);
  }
  return data;
}
