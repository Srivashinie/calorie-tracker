/**
 * Pure nutrition math: no I/O, safe to import on server and client.
 * All inputs and outputs are metric (kg, cm, kcal, grams).
 */

export const SEXES = ["male", "female"] as const;
export type Sex = (typeof SEXES)[number];

export const ACTIVITY_LEVELS = ["sedentary", "light", "moderate", "active", "very_active"] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

export const GOALS = ["lose", "maintain", "gain"] as const;
export type Goal = (typeof GOALS)[number];

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2, // desk job, little exercise
  light: 1.375, // light exercise 1–3 days/week
  moderate: 1.55, // moderate exercise 3–5 days/week
  active: 1.725, // hard exercise 6–7 days/week
  very_active: 1.9, // physical job + training
};

/** Selectable weekly rates (kg/week) per goal. */
export const GOAL_RATES: Record<Goal, readonly number[]> = {
  lose: [0.25, 0.5, 0.75, 1],
  maintain: [0],
  gain: [0.25, 0.5],
};

/** Energy in 1 kg of body weight change (approx.). */
export const KCAL_PER_KG = 7700;

/** Safety floors for the daily target. */
export const MIN_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

export const PROTEIN_G_PER_KG = 1.8; // within the 1.6–2.0 g/kg range
export const FAT_KCAL_SHARE = 0.25; // 25% of calories from fat

/** Whole years between birthDate and today (both YYYY-MM-DD or Date). */
export function ageOn(birthDate: string | Date, today: string | Date = new Date()): number {
  const b = typeof birthDate === "string" ? parseISODate(birthDate) : birthDate;
  const t = typeof today === "string" ? parseISODate(today) : today;
  let age = t.getFullYear() - b.getFullYear();
  const beforeBirthday =
    t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Basal metabolic rate, Mifflin–St Jeor (kcal/day). */
export function bmr(p: { sex: Sex; weightKg: number; heightCm: number; age: number }): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === "male" ? base + 5 : base - 161;
}

/** Total daily energy expenditure (kcal/day). */
export function tdee(bmrKcal: number, activity: ActivityLevel): number {
  return bmrKcal * ACTIVITY_FACTORS[activity];
}

/** Daily calorie change for a goal, e.g. lose 0.5 kg/week → −550 kcal/day. */
export function dailyAdjustment(goal: Goal, rateKgPerWeek: number): number {
  if (goal === "maintain") return 0;
  const kcal = (rateKgPerWeek * KCAL_PER_KG) / 7;
  return goal === "lose" ? -kcal : kcal;
}

export interface CalorieTarget {
  /** Rounded to the nearest 10 kcal. */
  kcal: number;
  /** True when the raw target was below the safe minimum and got raised. */
  raisedToMinimum: boolean;
}

export function calorieTarget(p: {
  tdeeKcal: number;
  goal: Goal;
  rateKgPerWeek: number;
  sex: Sex;
}): CalorieTarget {
  const raw = p.tdeeKcal + dailyAdjustment(p.goal, p.rateKgPerWeek);
  const min = MIN_KCAL[p.sex];
  const raisedToMinimum = raw < min;
  const kcal = roundTo(raisedToMinimum ? min : raw, 10);
  return { kcal, raisedToMinimum };
}

export interface MacroTargets {
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Protein from body weight, fat as a share of calories, carbs fill the rest (never negative). */
export function macroTargets(p: { kcal: number; weightKg: number }): MacroTargets {
  const proteinG = Math.round(PROTEIN_G_PER_KG * p.weightKg);
  const fatG = Math.round((p.kcal * FAT_KCAL_SHARE) / 9);
  const carbsG = Math.max(0, Math.round((p.kcal - proteinG * 4 - fatG * 9) / 4));
  return { proteinG, carbsG, fatG };
}

export interface TargetsInput {
  sex: Sex;
  birthDate: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: Goal;
  goalRateKgPerWeek: number;
}

export interface Targets extends MacroTargets {
  age: number;
  bmr: number;
  tdee: number;
  kcal: number;
  raisedToMinimum: boolean;
}

/** One-shot: profile inputs → every derived number shown on the review step. */
export function computeTargets(input: TargetsInput, today: string | Date = new Date()): Targets {
  const age = ageOn(input.birthDate, today);
  const bmrKcal = bmr({ sex: input.sex, weightKg: input.weightKg, heightCm: input.heightCm, age });
  const tdeeKcal = tdee(bmrKcal, input.activityLevel);
  const { kcal, raisedToMinimum } = calorieTarget({
    tdeeKcal,
    goal: input.goal,
    rateKgPerWeek: input.goal === "maintain" ? 0 : input.goalRateKgPerWeek,
    sex: input.sex,
  });
  return {
    age,
    bmr: Math.round(bmrKcal),
    tdee: Math.round(tdeeKcal),
    kcal,
    raisedToMinimum,
    ...macroTargets({ kcal, weightKg: input.weightKg }),
  };
}

// ── Unit conversion (storage is always metric) ──────────────────────────────
export const LB_PER_KG = 2.2046226218;
export const CM_PER_IN = 2.54;

export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const lbToKg = (lb: number) => lb / LB_PER_KG;
export const ftInToCm = (ft: number, inches: number) => (ft * 12 + inches) * CM_PER_IN;
export function cmToFtIn(cm: number): { ft: number; inches: number } {
  const totalIn = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(totalIn / 12), inches: totalIn % 12 };
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}
