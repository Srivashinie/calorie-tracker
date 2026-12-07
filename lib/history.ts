import type { EntryRow, WeightLog } from "./progress";
import { createClient } from "./supabase/server";

/** PostgREST returns at most 1000 rows per request by default, so longer reads are paged. */
const PAGE_SIZE = 1000;

async function fetchAll<T>(
  label: string,
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Failed to load ${label}: ${error.message}`);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return out;
  }
}

/**
 * Calorie and macro columns of every food entry between two local dates (inclusive).
 * RLS limits it to the signed-in user. Reads cookies → render inside <Suspense>.
 */
export async function getEntryRows(start: string, end: string): Promise<EntryRow[]> {
  const supabase = await createClient();
  return fetchAll("food history", (from, to) =>
    supabase
      .from("food_entries")
      .select("entry_date, kcal, protein_g, carbs_g, fat_g")
      .gte("entry_date", start)
      .lte("entry_date", end)
      .order("entry_date")
      .order("id")
      .range(from, to)
      .returns<EntryRow[]>(),
  );
}

/** Dates (with repeats) that have at least one food entry, from `since` onward. Used for streaks. */
export async function getLoggedDates(since: string): Promise<string[]> {
  const supabase = await createClient();
  const rows = await fetchAll("logged days", (from, to) =>
    supabase
      .from("food_entries")
      .select("entry_date")
      .gte("entry_date", since)
      .order("entry_date")
      .order("id")
      .range(from, to)
      .returns<{ entry_date: string }[]>(),
  );
  return rows.map((r) => r.entry_date);
}

/** Weigh-ins from `since` onward, oldest first (at most one per day, so no paging needed for a year). */
export async function getWeightLogs(since: string): Promise<WeightLog[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weight_logs")
    .select("id, log_date, weight_kg")
    .gte("log_date", since)
    .order("log_date")
    .returns<WeightLog[]>();
  if (error) throw new Error(`Failed to load weight logs: ${error.message}`);
  return data ?? [];
}

/** The most recent weigh-ins, newest first. */
export async function getRecentWeightLogs(limit = 10): Promise<WeightLog[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weight_logs")
    .select("id, log_date, weight_kg")
    .order("log_date", { ascending: false })
    .limit(limit)
    .returns<WeightLog[]>();
  if (error) throw new Error(`Failed to load weight logs: ${error.message}`);
  return data ?? [];
}
