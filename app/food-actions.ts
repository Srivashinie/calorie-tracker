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

export type ParsedSource = "ai" | "table";

/**
 * Saves parsed items (all or nothing). Each item keeps its source: "ai" (LLM) or "table" (built-in food table).
 * Returns the new row ids so the UI can offer Undo.
 */
export async function addParsedEntries(input: {
  entryDate: string;
  meal: string;
  rawText: string;
  items: (Omit<FoodEntryInput, "entryDate" | "meal"> & { source: ParsedSource })[];
}): Promise<{ ok: true; ids: string[] } | { ok: false; message: string }> {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, message: "There's nothing to add." };
  }
  if (input.items.length > 20) return { ok: false, message: "Too many items at once." };

  const rows = [];
  for (const item of input.items) {
    const parsed = foodEntryInputSchema.safeParse({ ...item, entryDate: input.entryDate, meal: input.meal });
    if (!parsed.success) {
      const label = item.name?.trim() || "an item";
      return { ok: false, message: `${label}: ${parsed.error.issues[0]?.message ?? "invalid values"}` };
    }
    const e = parsed.data;
    rows.push({
      entry_date: e.entryDate,
      meal: e.meal,
      raw_text: String(input.rawText ?? "").slice(0, 500) || null,
      name: e.name,
      kcal: Math.round(e.kcal * 10) / 10,
      protein_g: Math.round(e.proteinG * 10) / 10,
      carbs_g: Math.round(e.carbsG * 10) / 10,
      fat_g: Math.round(e.fatG * 10) / 10,
      quantity: e.quantity ?? null,
      unit: e.unit || null,
      source: item.source === "table" ? ("table" as const) : ("ai" as const),
    });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("food_entries").insert(rows).select("id"); // one statement → atomic
  if (error) {
    console.error("[food] bulk insert failed:", error);
    const hint = error.code === "23514" ? " (has migration 0005 been run?)" : "";
    return { ok: false, message: `Couldn't save those entries${hint}. Please try again.` };
  }
  refresh();
  return { ok: true, ids: (data ?? []).map((r) => r.id as string) };
}

/** Deletes several entries at once (used by Undo). RLS limits it to the user's own rows. */
export async function deleteFoodEntries(ids: string[]): Promise<ActionResult> {
  const parsed = z.array(z.uuid()).min(1).max(20).safeParse(ids);
  if (!parsed.success) return { ok: false, message: "Nothing to undo." };

  const supabase = await createClient();
  const { error } = await supabase.from("food_entries").delete().in("id", parsed.data);
  if (error) {
    console.error("[food] bulk delete failed:", error);
    return { ok: false, message: "Couldn't undo. Please delete the entries manually." };
  }
  refresh();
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
