"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { profileInputSchema, type ProfileInput } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

export type SaveProfileResult = { ok: false; message: string };

export async function saveProfile(input: ProfileInput): Promise<SaveProfileResult> {
  const parsed = profileInputSchema.safeParse(input);
  if (!parsed.success) {
    const first = z.prettifyError(parsed.error).split("\n").slice(0, 2).join(" ");
    return { ok: false, message: `Please check your details: ${first}` };
  }
  const p = parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { ok: false, message: "Your session expired. Please sign in again." };

  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    display_name: p.displayName || null,
    sex: p.sex,
    birth_date: p.birthDate,
    height_cm: Math.round(p.heightCm * 10) / 10,
    weight_kg: Math.round(p.weightKg * 10) / 10,
    activity_level: p.activityLevel,
    goal: p.goal,
    goal_rate_kg_per_week: p.goalRateKgPerWeek,
    target_kcal: p.targetKcal,
    target_protein_g: p.targetProteinG,
    target_carbs_g: p.targetCarbsG,
    target_fat_g: p.targetFatG,
    unit_system: p.unitSystem,
    timezone: p.timezone,
  });

  if (error) {
    console.error("[onboarding] profile upsert failed:", error);
    // PGRST205 / 42P01 = table not found → the SQL migration hasn't been run yet.
    const missingTable = error.code === "PGRST205" || error.code === "42P01";
    const hint = missingTable ? " (has the database migration been run?)" : "";
    return { ok: false, message: `Couldn't save your profile${hint}. Please try again.` };
  }

  redirect("/");
}
