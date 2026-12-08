"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { foodEntryInputSchema, type FoodEntryInput } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { MEALS } from "@/lib/totals";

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

const sourceSchema = z.enum(["manual", "ai", "table"]);

/** Logs a recent food or favourite again (one tap). Keeps its original source label. */
export async function relogFood(input: {
  entryDate: string;
  meal: string;
  food: { name: string; quantity: number | null; unit: string | null; kcal: number; protein_g: number; carbs_g: number; fat_g: number; source: string };
}): Promise<ActionResult> {
  const f = input.food;
  const parsed = foodEntryInputSchema.safeParse({
    entryDate: input.entryDate,
    meal: input.meal,
    name: f?.name,
    kcal: Number(f?.kcal),
    proteinG: Number(f?.protein_g),
    carbsG: Number(f?.carbs_g),
    fatG: Number(f?.fat_g),
    quantity: f?.quantity == null ? undefined : Number(f.quantity),
    unit: f?.unit || undefined,
  });
  const source = sourceSchema.safeParse(f?.source);
  if (!parsed.success || !source.success) return { ok: false, message: "Couldn't add that food." };
  const e = parsed.data;

  const supabase = await createClient();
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
    source: source.data,
  });
  if (error) {
    console.error("[food] relog failed:", error);
    return { ok: false, message: "Couldn't add that food. Please try again." };
  }
  refresh();
  return { ok: true };
}

/** Saves a logged entry as a favourite. A favourite with the same name (any case) is replaced. */
export async function addFavorite(entryId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(entryId).success) return { ok: false, message: "Invalid entry." };

  const supabase = await createClient();
  const { data: entry, error: readError } = await supabase
    .from("food_entries")
    .select("name, quantity, unit, kcal, protein_g, carbs_g, fat_g, source")
    .eq("id", entryId)
    .maybeSingle();
  if (readError || !entry) return { ok: false, message: "Couldn't find that entry." };

  // user_id defaults to auth.uid(); name_key is generated from name.
  const { error } = await supabase.from("favorite_foods").upsert(entry, { onConflict: "user_id,name_key" });
  if (error) {
    console.error("[favorites] upsert failed:", error);
    const hint = error.code === "PGRST205" || error.code === "42501" ? " (has migration 0006 been run?)" : "";
    return { ok: false, message: `Couldn't save the favourite${hint}.` };
  }
  refresh();
  return { ok: true };
}

export async function removeFavorite(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid favourite." };

  const supabase = await createClient();
  const { error } = await supabase.from("favorite_foods").delete().eq("id", id);
  if (error) {
    console.error("[favorites] delete failed:", error);
    return { ok: false, message: "Couldn't remove the favourite. Please try again." };
  }
  refresh();
  return { ok: true };
}

const copyMealSchema = z.object({ fromDate: z.iso.date(), toDate: z.iso.date(), meal: z.enum(MEALS) });

/**
 * Copies one meal's entries from another day. The server reads the source entries itself (the client only
 * names the day and meal), and refuses if the target meal already has entries, so a double tap can't copy twice.
 */
export async function copyMeal(input: z.input<typeof copyMealSchema>): Promise<ActionResult> {
  const parsed = copyMealSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid copy request." };
  const { fromDate, toDate, meal } = parsed.data;
  if (fromDate === toDate) return { ok: false, message: "Pick a different day to copy from." };

  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from("food_entries")
    .select("id", { count: "exact", head: true })
    .eq("entry_date", toDate)
    .eq("meal", meal);
  if (countError) return { ok: false, message: "Couldn't copy. Please try again." };
  if ((count ?? 0) > 0) return { ok: false, message: "This meal already has entries." };

  const { data: source, error: readError } = await supabase
    .from("food_entries")
    .select("raw_text, name, quantity, unit, kcal, protein_g, carbs_g, fat_g, source")
    .eq("entry_date", fromDate)
    .eq("meal", meal)
    .order("created_at");
  if (readError) return { ok: false, message: "Couldn't copy. Please try again." };
  if (!source || source.length === 0) return { ok: false, message: "There's nothing to copy." };

  const { error } = await supabase
    .from("food_entries")
    .insert(source.map((e) => ({ ...e, entry_date: toDate, meal }))); // one statement → atomic
  if (error) {
    console.error("[food] copy failed:", error);
    return { ok: false, message: "Couldn't copy. Please try again." };
  }
  refresh();
  return { ok: true };
}
