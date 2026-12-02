import { z } from "zod";
import { ACTIVITY_LEVELS, GOALS, SEXES, ageOn } from "./nutrition";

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
