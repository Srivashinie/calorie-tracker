"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/app/food-actions";
import { createClient } from "@/lib/supabase/server";

const date = z.iso.date();

function fail(label: string, error: { code?: string; message: string }): ActionResult {
  console.error(`[activity] ${label} failed:`, error);
  const hint = error.code === "PGRST205" || error.code === "42501" || error.code === "42703" ? " (has migration 0007 been run?)" : "";
  return { ok: false, message: `Couldn't ${label}${hint}. Please try again.` };
}

// ── Water ────────────────────────────────────────────────────────────────────

const waterSchema = z.object({
  date,
  ml: z.int("Amount must be a whole number of ml.").min(1, "Amount must be more than 0.").max(2000, "That's more than 2 litres at once."),
});

/** Adds one drink (ml) to a day. */
export async function addWater(input: z.input<typeof waterSchema>): Promise<ActionResult> {
  const parsed = waterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid amount." };

  const supabase = await createClient();
  const { error } = await supabase.from("water_logs").insert({ log_date: parsed.data.date, ml: parsed.data.ml });
  if (error) return fail("add water", error);
  refresh();
  return { ok: true };
}

/** Removes the most recent water add for a day. */
export async function undoLastWater(logDate: string): Promise<ActionResult> {
  if (!date.safeParse(logDate).success) return { ok: false, message: "Invalid date." };

  const supabase = await createClient();
  const { data: last, error: readError } = await supabase
    .from("water_logs")
    .select("id")
    .eq("log_date", logDate)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) return fail("undo", readError);
  if (!last) return { ok: false, message: "Nothing to undo." };

  const { error } = await supabase.from("water_logs").delete().eq("id", last.id);
  if (error) return fail("undo", error);
  refresh();
  return { ok: true };
}

const goalSchema = z.int("Goal must be a whole number of ml.").min(500, "Goal must be at least 500 ml.").max(10000, "Goal must be at most 10,000 ml.");

/** Updates the daily water goal on the profile. */
export async function setWaterGoal(goalMl: number): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(goalMl);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid goal." };

  const supabase = await createClient();
  // RLS limits the update to the user's own profile row.
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, message: "Please sign in again." };

  const { error } = await supabase.from("profiles").update({ water_goal_ml: parsed.data }).eq("id", userId);
  if (error) return fail("save the goal", error);
  refresh();
  return { ok: true };
}

// ── Exercise ─────────────────────────────────────────────────────────────────

const exerciseSchema = z.object({
  date,
  name: z.string().trim().min(1, "Please enter an activity.").max(100),
  minutes: z.int("Minutes must be a whole number.").min(1, "Minutes must be more than 0.").max(1440).optional(),
  kcal: z.number({ error: "Please enter the calories burned." }).min(0, "Can't be negative.").max(5000, "That looks too high."),
});

export type ExerciseInput = z.input<typeof exerciseSchema>;

export async function addExercise(input: ExerciseInput): Promise<ActionResult> {
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the activity." };
  const e = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("exercise_entries").insert({
    entry_date: e.date,
    name: e.name,
    minutes: e.minutes ?? null,
    kcal: Math.round(e.kcal * 10) / 10,
  });
  if (error) return fail("save the activity", error);
  refresh();
  return { ok: true };
}

export async function deleteExercise(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid activity." };

  const supabase = await createClient();
  const { error } = await supabase.from("exercise_entries").delete().eq("id", id);
  if (error) return fail("delete the activity", error);
  refresh();
  return { ok: true };
}
