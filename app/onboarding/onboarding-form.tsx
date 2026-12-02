"use client";

import { useMemo, useState, useTransition } from "react";
import {
  ACTIVITY_LEVELS,
  GOAL_RATES,
  cmToFtIn,
  computeTargets,
  ftInToCm,
  kgToLb,
  lbToKg,
  type ActivityLevel,
  type Goal,
  type Sex,
} from "@/lib/nutrition";
import type { Profile } from "@/lib/profile";
import { saveProfile } from "./actions";

const ACTIVITY_INFO: Record<ActivityLevel, { label: string; hint: string }> = {
  sedentary: { label: "Sedentary", hint: "Desk job, little or no exercise" },
  light: { label: "Lightly active", hint: "Light exercise 1–3 days a week" },
  moderate: { label: "Moderately active", hint: "Exercise 3–5 days a week" },
  active: { label: "Very active", hint: "Hard exercise 6–7 days a week" },
  very_active: { label: "Extremely active", hint: "Physical job plus training" },
};

const GOAL_INFO: Record<Goal, string> = {
  lose: "Lose weight",
  maintain: "Maintain weight",
  gain: "Gain weight",
};

const STEPS = ["About you", "Activity", "Goal", "Your targets"] as const;

type Units = "metric" | "imperial";

interface FormState {
  displayName: string;
  units: Units;
  sex: Sex | "";
  birthDate: string;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weightKg: string;
  weightLb: string;
  activityLevel: ActivityLevel | "";
  goal: Goal | "";
  rate: number;
}

function initialState(p: Profile | null): FormState {
  if (!p) {
    return {
      displayName: "", units: "metric", sex: "", birthDate: "", heightCm: "", heightFt: "",
      heightIn: "", weightKg: "", weightLb: "", activityLevel: "", goal: "", rate: 0.5,
    };
  }
  const { ft, inches } = cmToFtIn(p.height_cm);
  return {
    displayName: p.display_name ?? "",
    units: p.unit_system,
    sex: p.sex,
    birthDate: p.birth_date,
    heightCm: String(p.height_cm),
    heightFt: String(ft),
    heightIn: String(inches),
    weightKg: String(p.weight_kg),
    weightLb: kgToLb(p.weight_kg).toFixed(1),
    activityLevel: p.activity_level,
    goal: p.goal,
    rate: p.goal === "maintain" ? 0.5 : p.goal_rate_kg_per_week,
  };
}

/** Metric height/weight from whichever unit fields are active (NaN if empty). */
function metric(s: FormState) {
  const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
  if (s.units === "metric") return { heightCm: num(s.heightCm), weightKg: num(s.weightKg) };
  return {
    heightCm: ftInToCm(num(s.heightFt), num(s.heightIn || "0")),
    weightKg: lbToKg(num(s.weightLb)),
  };
}

function validateStep(step: number, s: FormState): string | null {
  if (step === 0) {
    if (!s.sex) return "Please choose a sex (used for the BMR formula).";
    if (!s.birthDate) return "Please enter your date of birth.";
    const { heightCm, weightKg } = metric(s);
    if (!(heightCm >= 100 && heightCm <= 250)) return "Please enter a valid height.";
    if (!(weightKg >= 30 && weightKg <= 300)) return "Please enter a valid weight.";
  }
  if (step === 1 && !s.activityLevel) return "Please choose your activity level.";
  if (step === 2 && !s.goal) return "Please choose a goal.";
  return null;
}

export function OnboardingForm({ profile }: { profile: Profile | null }) {
  const [step, setStep] = useState(0);
  const [s, setS] = useState<FormState>(() => initialState(profile));
  const [error, setError] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string> | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setS((prev) => ({ ...prev, [key]: value }));

  const targets = useMemo(() => {
    if (!s.sex || !s.activityLevel || !s.goal || !s.birthDate) return null;
    const { heightCm, weightKg } = metric(s);
    if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg)) return null;
    return computeTargets({
      sex: s.sex,
      birthDate: s.birthDate,
      heightCm,
      weightKg,
      activityLevel: s.activityLevel,
      goal: s.goal,
      goalRateKgPerWeek: s.rate,
    });
  }, [s]);

  const recommended = targets && {
    kcal: String(targets.kcal),
    protein: String(targets.proteinG),
    carbs: String(targets.carbsG),
    fat: String(targets.fatG),
  };
  const values = overrides ?? recommended;

  function next() {
    const problem = validateStep(step, s);
    if (problem) return setError(problem);
    setError(null);
    if (step === 2) setOverrides(null); // re-derive targets when entering review
    setStep(step + 1);
  }

  function submit() {
    if (!values || !s.sex || !s.activityLevel || !s.goal) return;
    const { heightCm, weightKg } = metric(s);
    setError(null);
    startTransition(async () => {
      const result = await saveProfile({
        displayName: s.displayName,
        sex: s.sex as Sex,
        birthDate: s.birthDate,
        heightCm,
        weightKg,
        activityLevel: s.activityLevel as ActivityLevel,
        goal: s.goal as Goal,
        goalRateKgPerWeek: s.goal === "maintain" ? 0 : s.rate,
        unitSystem: s.units,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        targetKcal: Math.round(Number(values.kcal)),
        targetProteinG: Math.round(Number(values.protein)),
        targetCarbsG: Math.round(Number(values.carbs)),
        targetFatG: Math.round(Number(values.fat)),
      });
      // On success the action redirects; we only get here on failure.
      if (result && !result.ok) setError(result.message);
    });
  }

  const input =
    "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";
  const choice = (active: boolean) =>
    `w-full rounded-lg border px-3 py-2 text-left ${
      active
        ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
        : "border-zinc-300 dark:border-zinc-700"
    }`;

  return (
    <div className="space-y-6">
      {/* Progress */}
      <ol className="flex gap-2 text-xs">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1 space-y-1">
            <div className={`h-1 rounded-full ${i <= step ? "bg-zinc-900 dark:bg-zinc-100" : "bg-zinc-200 dark:bg-zinc-800"}`} />
            <span className={i === step ? "font-medium" : "text-zinc-400"}>{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="space-y-4">
          <Field label="Name (optional)">
            <input className={input} value={s.displayName} maxLength={60}
              onChange={(e) => set("displayName", e.target.value)} />
          </Field>
          <Field label="Units">
            <div className="grid grid-cols-2 gap-2">
              {(["metric", "imperial"] as const).map((u) => (
                <button key={u} type="button" className={choice(s.units === u)} onClick={() => set("units", u)}>
                  {u === "metric" ? "kg / cm" : "lb / ft-in"}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Sex (for the calorie formula)">
            <div className="grid grid-cols-2 gap-2">
              {(["female", "male"] as const).map((x) => (
                <button key={x} type="button" className={choice(s.sex === x)} onClick={() => set("sex", x)}>
                  {x === "female" ? "Female" : "Male"}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Date of birth">
            <input type="date" className={input} value={s.birthDate}
              onChange={(e) => set("birthDate", e.target.value)} />
          </Field>
          {s.units === "metric" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Height (cm)">
                <input inputMode="decimal" className={input} value={s.heightCm}
                  onChange={(e) => set("heightCm", e.target.value)} />
              </Field>
              <Field label="Weight (kg)">
                <input inputMode="decimal" className={input} value={s.weightKg}
                  onChange={(e) => set("weightKg", e.target.value)} />
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              <Field label="Height (ft)">
                <input inputMode="numeric" className={input} value={s.heightFt}
                  onChange={(e) => set("heightFt", e.target.value)} />
              </Field>
              <Field label="(in)">
                <input inputMode="numeric" className={input} value={s.heightIn}
                  onChange={(e) => set("heightIn", e.target.value)} />
              </Field>
              <Field label="Weight (lb)">
                <input inputMode="decimal" className={input} value={s.weightLb}
                  onChange={(e) => set("weightLb", e.target.value)} />
              </Field>
            </div>
          )}
        </section>
      )}

      {step === 1 && (
        <section className="space-y-2">
          {ACTIVITY_LEVELS.map((a) => (
            <button key={a} type="button" className={choice(s.activityLevel === a)} onClick={() => set("activityLevel", a)}>
              <div className="font-medium">{ACTIVITY_INFO[a].label}</div>
              <div className="text-sm opacity-70">{ACTIVITY_INFO[a].hint}</div>
            </button>
          ))}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-4">
          <div className="space-y-2">
            {(Object.keys(GOAL_INFO) as Goal[]).map((g) => (
              <button key={g} type="button" className={choice(s.goal === g)}
                onClick={() => {
                  set("goal", g);
                  if (g !== "maintain" && !GOAL_RATES[g].includes(s.rate)) set("rate", GOAL_RATES[g][0]);
                }}>
                {GOAL_INFO[g]}
              </button>
            ))}
          </div>
          {s.goal && s.goal !== "maintain" && (
            <Field label={`How fast? (per week)`}>
              <div className="grid grid-cols-4 gap-2">
                {GOAL_RATES[s.goal].map((r) => (
                  <button key={r} type="button" className={choice(s.rate === r)} onClick={() => set("rate", r)}>
                    {s.units === "metric" ? `${r} kg` : `${kgToLb(r).toFixed(1)} lb`}
                  </button>
                ))}
              </div>
            </Field>
          )}
        </section>
      )}

      {step === 3 && targets && values && (
        <section className="space-y-4">
          <dl className="grid grid-cols-3 gap-2 text-center text-sm">
            <Stat label="Age" value={`${targets.age}`} />
            <Stat label="BMR" value={`${targets.bmr} kcal`} />
            <Stat label="TDEE" value={`${targets.tdee} kcal`} />
          </dl>
          {targets.raisedToMinimum && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              Your goal rate would put you below the safe minimum, so the target was raised. Consider a slower rate.
            </p>
          )}
          <p className="text-sm text-zinc-500">Recommended daily targets. You can adjust any of them.</p>
          <div className="grid grid-cols-2 gap-3">
            {([
              ["kcal", "Calories (kcal)"],
              ["protein", "Protein (g)"],
              ["carbs", "Carbs (g)"],
              ["fat", "Fat (g)"],
            ] as const).map(([key, label]) => (
              <Field key={key} label={label}>
                <input inputMode="numeric" className={input} value={values[key]}
                  onChange={(e) => setOverrides({ ...values, [key]: e.target.value })} />
              </Field>
            ))}
          </div>
          {overrides && (
            <button type="button" className="text-sm underline" onClick={() => setOverrides(null)}>
              Reset to recommended
            </button>
          )}
        </section>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        {step > 0 && (
          <button type="button" disabled={pending} onClick={() => { setError(null); setStep(step - 1); }}
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700">
            Back
          </button>
        )}
        {step < 3 ? (
          <button type="button" onClick={next}
            className="flex-1 rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
            Next
          </button>
        ) : (
          <button type="button" onClick={submit} disabled={pending}
            className="flex-1 rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
            {pending ? "Saving…" : "Save and start tracking"}
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-zinc-100 p-2 dark:bg-zinc-900">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
