import { describe, expect, it } from "vitest";
import {
  ageOn,
  bmr,
  calorieTarget,
  cmToFtIn,
  computeTargets,
  dailyAdjustment,
  ftInToCm,
  kgToLb,
  lbToKg,
  macroTargets,
  tdee,
} from "./nutrition";

describe("ageOn", () => {
  it("counts a birthday that has already happened this year", () => {
    expect(ageOn("1996-06-15", "2026-11-30")).toBe(30);
  });
  it("does not count a birthday later this year", () => {
    expect(ageOn("1996-12-15", "2026-11-30")).toBe(29);
  });
  it("counts the birthday itself", () => {
    expect(ageOn("1996-11-30", "2026-11-30")).toBe(30);
  });
});

describe("bmr (Mifflin–St Jeor)", () => {
  it("male reference: 80 kg, 180 cm, 30 y → 1780", () => {
    expect(bmr({ sex: "male", weightKg: 80, heightCm: 180, age: 30 })).toBe(1780);
  });
  it("female reference: 60 kg, 165 cm, 25 y → 1345.25", () => {
    expect(bmr({ sex: "female", weightKg: 60, heightCm: 165, age: 25 })).toBeCloseTo(1345.25);
  });
});

describe("tdee", () => {
  it("applies the activity factor", () => {
    expect(tdee(1780, "moderate")).toBeCloseTo(2759);
    expect(tdee(1000, "sedentary")).toBeCloseTo(1200);
    expect(tdee(1000, "very_active")).toBeCloseTo(1900);
  });
});

describe("dailyAdjustment", () => {
  it("losing 0.5 kg/week is −550 kcal/day", () => {
    expect(dailyAdjustment("lose", 0.5)).toBeCloseTo(-550);
  });
  it("gaining 0.25 kg/week is +275 kcal/day", () => {
    expect(dailyAdjustment("gain", 0.25)).toBeCloseTo(275);
  });
  it("maintain ignores the rate", () => {
    expect(dailyAdjustment("maintain", 1)).toBe(0);
  });
});

describe("calorieTarget", () => {
  it("subtracts the deficit and rounds to 10 kcal", () => {
    expect(calorieTarget({ tdeeKcal: 2759, goal: "lose", rateKgPerWeek: 0.5, sex: "male" })).toEqual({
      kcal: 2210,
      raisedToMinimum: false,
    });
  });
  it("raises a too-low female target to 1200", () => {
    expect(calorieTarget({ tdeeKcal: 1112, goal: "lose", rateKgPerWeek: 0.5, sex: "female" })).toEqual({
      kcal: 1200,
      raisedToMinimum: true,
    });
  });
  it("raises a too-low male target to 1500", () => {
    expect(calorieTarget({ tdeeKcal: 1900, goal: "lose", rateKgPerWeek: 1, sex: "male" })).toEqual({
      kcal: 1500,
      raisedToMinimum: true,
    });
  });
});

describe("macroTargets", () => {
  it("protein 1.8 g/kg, fat 25% of kcal, carbs fill the rest", () => {
    // protein 144 g (576 kcal), fat 61 g (549 kcal), carbs (2210-576-549)/4 = 271
    expect(macroTargets({ kcal: 2210, weightKg: 80 })).toEqual({ proteinG: 144, fatG: 61, carbsG: 271 });
  });
  it("macro calories add up to roughly the target", () => {
    const m = macroTargets({ kcal: 1800, weightKg: 65 });
    expect(Math.abs(m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9 - 1800)).toBeLessThanOrEqual(10);
  });
  it("never returns negative carbs", () => {
    expect(macroTargets({ kcal: 1200, weightKg: 200 }).carbsG).toBe(0);
  });
});

describe("computeTargets", () => {
  it("end-to-end for the male reference profile", () => {
    expect(
      computeTargets(
        {
          sex: "male",
          birthDate: "1996-06-15",
          heightCm: 180,
          weightKg: 80,
          activityLevel: "moderate",
          goal: "lose",
          goalRateKgPerWeek: 0.5,
        },
        "2026-11-30",
      ),
    ).toEqual({
      age: 30,
      bmr: 1780,
      tdee: 2759,
      kcal: 2210,
      raisedToMinimum: false,
      proteinG: 144,
      fatG: 61,
      carbsG: 271,
    });
  });
  it("maintain ignores any leftover rate", () => {
    const t = computeTargets(
      {
        sex: "female",
        birthDate: "2001-01-01",
        heightCm: 165,
        weightKg: 60,
        activityLevel: "light",
        goal: "maintain",
        goalRateKgPerWeek: 0.5,
      },
      "2026-11-30",
    );
    expect(t.kcal).toBe(Math.round(t.tdee / 10) * 10);
  });
});

describe("unit conversion", () => {
  it("kg ↔ lb round-trips", () => {
    expect(kgToLb(100)).toBeCloseTo(220.46, 2);
    expect(lbToKg(kgToLb(72.5))).toBeCloseTo(72.5);
  });
  it("ft/in ↔ cm", () => {
    expect(ftInToCm(5, 10)).toBeCloseTo(177.8);
    expect(cmToFtIn(177.8)).toEqual({ ft: 5, inches: 10 });
  });
});
