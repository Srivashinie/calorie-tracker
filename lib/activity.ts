/**
 * Pure helpers for water and exercise. No server imports, so Vitest can load it.
 */

/**
 * Share of exercise calories added back to the day's budget (0–1).
 * 0 = exercise is recorded but doesn't change the budget (the user's choice, 2026-12-07): the calorie target
 * already includes the activity level from onboarding. Set to 0.5 or 1 to "eat back" some or all of it.
 */
export const EXERCISE_CREDIT_SHARE = 0;

/** kcal added to the day's budget for the given exercise kcal, rounded to whole kcal. */
export function exerciseCredit(burnedKcal: number, share: number = EXERCISE_CREDIT_SHARE): number {
  if (!(burnedKcal > 0) || !(share > 0)) return 0;
  return Math.round(burnedKcal * Math.min(share, 1));
}

export interface ExerciseEntry {
  id: string;
  entry_date: string;
  name: string;
  minutes: number | null;
  kcal: number;
  created_at: string;
}

/** Total kcal burned, rounded to whole kcal. Number() guards against numeric columns arriving as strings. */
export function totalBurned(entries: Pick<ExerciseEntry, "kcal">[]): number {
  return Math.round(entries.reduce((sum, e) => sum + Number(e.kcal), 0));
}

export interface WaterLog {
  id: string;
  log_date: string;
  ml: number;
  created_at: string;
}

export interface WaterProgress {
  ml: number;
  goalMl: number;
  /** 0–1, capped at 1. */
  fraction: number;
  reached: boolean;
}

export function waterProgress(logs: Pick<WaterLog, "ml">[], goalMl: number): WaterProgress {
  const ml = logs.reduce((sum, l) => sum + Number(l.ml), 0);
  const fraction = goalMl > 0 ? Math.min(ml / goalMl, 1) : 0;
  return { ml, goalMl, fraction, reached: goalMl > 0 && ml >= goalMl };
}

export type WaterUnit = "ml" | "oz";

export const ML_PER_FL_OZ = 29.5735;

/**
 * Water is always shown in ml, whatever the profile's unit system (the user's choice, 2026-12-07; weight still
 * follows the profile). The oz helpers below stay so a separate water-unit setting can be added later.
 */
export const WATER_UNIT: WaterUnit = "ml";

/** ml → display amount: whole ml, or fl oz to one decimal. */
export function displayWater(ml: number, unit: WaterUnit): number {
  return unit === "oz" ? Math.round((ml / ML_PER_FL_OZ) * 10) / 10 : Math.round(ml);
}

/** Display amount → whole ml. */
export function toMl(amount: number, unit: WaterUnit): number {
  return Math.round(unit === "oz" ? amount * ML_PER_FL_OZ : amount);
}

/** Quick-add buttons in the display unit. */
export const WATER_PRESETS: Record<WaterUnit, readonly number[]> = { ml: [250, 500], oz: [8, 16] };
