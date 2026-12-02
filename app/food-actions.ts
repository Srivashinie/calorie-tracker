"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { foodEntryInputSchema, type FoodEntryInput } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { ok: true } | { ok: false; message: string };

export async function addFoodEntry(input: FoodEntryInput): Promise<ActionResult> {
  const parsed = foodEntryInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the entry." };
  }
  const e = parsed.data;

  const supabase = await createClient();
  // user_id defaults to auth.uid() in the database; RLS rejects anything else.
  const { error } = await supabase.from("food_entries").insert({
    entry_date: e.entryDate,
    meal: e.meal,
    name: e.name,
    kcal: Math.round(e.kcal * 10) / 10,
    protein_g: Math.round(e.proteinG * 10) / 10,
    carbs_g: Math.round(e.carbsG * 10) / 10,
    fat_g: Math.round(e.fatG * 10) / 10,
    quantity: e.quantity ?? null,
    unit: e.unit || null,
    source: "manual",
  });

  if (error) {
    console.error("[food] insert failed:", error);
    return { ok: false, message: "Couldn't save that entry. Please try again." };
  }
  refresh(); // re-render the dashboard with the new totals
  return { ok: true };
}

export async function deleteFoodEntry(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid entry." };

  const supabase = await createClient();
  const { error } = await supabase.from("food_entries").delete().eq("id", id);
  if (error) {
    console.error("[food] delete failed:", error);
    return { ok: false, message: "Couldn't delete that entry. Please try again." };
  }
  refresh();
  return { ok: true };
}
