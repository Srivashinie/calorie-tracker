/**
 * Pure helpers for the Progress page: daily series, weekly averages, streaks and weight.
 * Dates are local "YYYY-MM-DD" strings (see lib/dates.ts). No server imports, so Vitest can load it.
 */
import { addDays } from "./dates";
import { kgToLb } from "./nutrition";

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
export const DEFAULT_RANGE: Range = 30;

/** "7" | "30" | "90" → that range; anything else → the default (30). */
export function parseRange(value: unknown): Range {
  const n = Number(value);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : DEFAULT_RANGE;
}

/** The minimal food_entries columns the Progress page needs. */
export interface EntryRow {
  entry_date: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface DayTotal {
  date: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** At least one food was logged that day. */
  logged: boolean;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Every date from start to end inclusive. Empty if start > end. */
export function dateRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** One row per day from start to end (inclusive); days without entries are zeros with logged=false. */
export function dailySeries(rows: EntryRow[], start: string, end: string): DayTotal[] {
  const byDate = new Map<string, DayTotal>();
  for (const date of dateRange(start, end)) {
    byDate.set(date, { date, kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, logged: false });
  }
  for (const r of rows) {
    const day = byDate.get(r.entry_date);
    if (!day) continue; // outside the range
    day.kcal += Number(r.kcal);
    day.proteinG += Number(r.protein_g);
    day.carbsG += Number(r.carbs_g);
    day.fatG += Number(r.fat_g);
    day.logged = true;
  }
  return [...byDate.values()].map((d) => ({
    ...d,
    kcal: round1(d.kcal),
    proteinG: round1(d.proteinG),
    carbsG: round1(d.carbsG),
    fatG: round1(d.fatG),
  }));
}

export interface Average {
  /** Number of logged days the average is taken over. */
  days: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Average per logged day (unlogged days are skipped, not counted as 0). All zeros when nothing is logged. */
export function averageOfLogged(days: DayTotal[]): Average {
  const logged = days.filter((d) => d.logged);
  const n = logged.length;
  if (n === 0) return { days: 0, kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  const sum = (pick: (d: DayTotal) => number) => logged.reduce((acc, d) => acc + pick(d), 0);
  return {
    days: n,
    kcal: Math.round(sum((d) => d.kcal) / n),
    proteinG: Math.round(sum((d) => d.proteinG) / n),
    carbsG: Math.round(sum((d) => d.carbsG) / n),
    fatG: Math.round(sum((d) => d.fatG) / n),
  };
}

/** The Monday on or before the given date. */
export function weekStart(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(isoDate, -((dow + 6) % 7));
}

export interface WeekAverage extends Average {
  /** Monday of the week. */
  weekStart: string;
  /** Days of this week that fall inside the series (the first and last week may be partial). */
  daysInRange: number;
}

/** Monday-based weeks, oldest first, each averaged over its logged days. */
export function weeklyAverages(series: DayTotal[]): WeekAverage[] {
  const weeks = new Map<string, DayTotal[]>();
  for (const day of series) {
    const key = weekStart(day.date);
    const list = weeks.get(key);
    if (list) list.push(day);
    else weeks.set(key, [day]);
  }
  return [...weeks.entries()].map(([start, days]) => ({
    weekStart: start,
    daysInRange: days.length,
    ...averageOfLogged(days),
  }));
}

export interface Streaks {
  /** Consecutive logged days ending today, or ending yesterday if today isn't logged yet. */
  current: number;
  /** Longest run of consecutive logged days among the given dates. */
  longest: number;
  /** True when today has at least one entry. */
  loggedToday: boolean;
}

/** Streaks from the list of dates with at least one entry (duplicates and any order are fine). */
export function streaks(loggedDates: string[], today: string): Streaks {
  const set = new Set(loggedDates.filter((d) => d <= today));
  const loggedToday = set.has(today);

  let current = 0;
  for (let d = loggedToday ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) current++;

  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of [...set].sort()) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  return { current, longest, loggedToday };
}

export type WeightUnit = "kg" | "lb";

export function weightUnitFor(unitSystem: "metric" | "imperial"): WeightUnit {
  return unitSystem === "imperial" ? "lb" : "kg";
}

/** kg → the display unit, rounded to 0.1. */
export function displayWeight(kg: number, unit: WeightUnit): number {
  return round1(unit === "lb" ? kgToLb(Number(kg)) : Number(kg));
}

export interface WeightLog {
  id: string;
  log_date: string;
  weight_kg: number;
}

export interface WeightPoint {
  date: string;
  /** Days since the start of the range (for an evenly spaced time axis). */
  day: number;
  weight: number;
}

/** Weigh-ins inside [start, end], oldest first, converted to the display unit. */
export function weightSeries(logs: WeightLog[], start: string, end: string, unit: WeightUnit): WeightPoint[] {
  const index = new Map(dateRange(start, end).map((d, i) => [d, i]));
  return logs
    .filter((l) => index.has(l.log_date))
    .sort((a, b) => a.log_date.localeCompare(b.log_date))
    .map((l) => ({ date: l.log_date, day: index.get(l.log_date)!, weight: displayWeight(l.weight_kg, unit) }));
}

/** Last minus first weigh-in (in the points' unit), or null with fewer than two weigh-ins. */
export function weightChange(points: WeightPoint[]): number | null {
  if (points.length < 2) return null;
  return round1(points[points.length - 1].weight - points[0].weight);
}

/** How far the latest weigh-in is from the profile weight before we suggest updating the profile. */
export const PROFILE_DRIFT_KG = 2;
