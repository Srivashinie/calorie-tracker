"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/app/food-actions";
import { todayIn } from "@/lib/dates";
import { getProfile } from "@/lib/profile";
import { weightLogInputSchema, type WeightLogInput } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

/** Saves one weigh-in. Logging the same day again replaces that day's weight. */
export async function logWeight(input: WeightLogInput): Promise<ActionResult> {
  const parsed = weightLogInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the weight." };
  }
  const { date, weightKg } = parsed.data;

  const profile = await getProfile();
  if (!profile) return { ok: false, message: "Please finish your profile first." };
  if (date > todayIn(profile.timezone)) return { ok: false, message: "You can't log a weight in the future." };

  const supabase = await createClient();
  // user_id defaults to auth.uid(); the unique (user_id, log_date) makes this an upsert per day.
  const { error } = await supabase
    .from("weight_logs")
    .upsert({ log_date: date, weight_kg: weightKg }, { onConflict: "user_id,log_date" });

  if (error) {
    console.error("[weight] upsert failed:", error);
    return { ok: false, message: "Couldn't save your weight. Please try again." };
  }
  refresh();
  return { ok: true };
}

export async function deleteWeightLog(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid weigh-in." };

  const supabase = await createClient();
  const { error } = await supabase.from("weight_logs").delete().eq("id", id);
  if (error) {
    console.error("[weight] delete failed:", error);
    return { ok: false, message: "Couldn't delete that weigh-in. Please try again." };
  }
  refresh();
  return { ok: true };
}
