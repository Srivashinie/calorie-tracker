import { z } from "zod";
import { ACTIVITY_LEVELS, GOALS, SEXES, ageOn, lbToKg } from "./nutrition";
import { MEALS } from "./totals";

const isoDate = z.iso.date(); // YYYY-MM-DD

/** Profile as submitted by the onboarding form: always metric. */
export const profileInputSchema = z
  .object({
    displayName: z.string().trim().max(60).optional(),
    sex: z.enum(SEXES),
    birthDate: isoDate.refine((d) => {
      const age = ageOn(d);
      return age >= 13 && age <= 100;
    }, "Age must be between 13 and 100."),
    heightCm: z.number().min(100, "Height looks too low.").max(250, "Height looks too high."),
    weightKg: z.number().min(30, "Weight looks too low.").max(300, "Weight looks too high."),
    activityLevel: z.enum(ACTIVITY_LEVELS),
    goal: z.enum(GOALS),
    goalRateKgPerWeek: z.number().min(0).max(1),
    unitSystem: z.enum(["metric", "imperial"]),
    timezone: z.string().min(1).max(64),
    targetKcal: z.int().min(800).max(6000),
    targetProteinG: z.int().min(0).max(500),
    targetCarbsG: z.int().min(0).max(1000),
    targetFatG: z.int().min(0).max(400),
  })
  .transform((p) => ({ ...p, goalRateKgPerWeek: p.goal === "maintain" ? 0 : p.goalRateKgPerWeek }));

export type ProfileInput = z.input<typeof profileInputSchema>;

/** Optional macro field: empty → 0. */
const grams = z
  .number({ error: "Macros must be numbers." })
  .min(0, "Can't be negative.")
  .max(1000, "That looks too high.")
  .default(0);

/** A food entry as submitted by the add-food form. */
export const foodEntryInputSchema = z.object({
  entryDate: z.iso.date(),
  meal: z.enum(MEALS),
  name: z.string().trim().min(1, "Please enter a food name.").max(200),
  kcal: z.number({ error: "Please enter the calories." }).min(0, "Can't be negative.").max(10000, "That looks too high."),
  proteinG: grams,
  carbsG: grams,
  fatG: grams,
  quantity: z.number({ error: "Amount must be a number." }).positive("Amount must be more than 0.").max(100000).optional(),
  unit: z.string().trim().max(30).optional(),
});

export type FoodEntryInput = z.input<typeof foodEntryInputSchema>;

/** A weigh-in as submitted by the weight form, converted to kg (0.1 precision, like the column). */
export const weightLogInputSchema = z
  .object({
    date: isoDate,
    weight: z.number({ error: "Please enter your weight." }).positive("Weight must be more than 0."),
    unit: z.enum(["kg", "lb"]),
  })
  .transform((w) => ({
    date: w.date,
    weightKg: Math.round((w.unit === "lb" ? lbToKg(w.weight) : w.weight) * 10) / 10,
  }))
  .refine((w) => w.weightKg >= 30, "Weight looks too low.")
  .refine((w) => w.weightKg <= 300, "Weight looks too high.");

export type WeightLogInput = z.input<typeof weightLogInputSchema>;
