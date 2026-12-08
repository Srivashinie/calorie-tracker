import { describe, expect, it } from "vitest";
import {
  EXERCISE_CREDIT_SHARE,
  WATER_PRESETS,
  WATER_UNIT,
  displayWater,
  exerciseCredit,
  toMl,
  totalBurned,
  waterProgress,
} from "./activity";

describe("exerciseCredit", () => {
  it("is off by default (the user chose 'none')", () => {
    expect(EXERCISE_CREDIT_SHARE).toBe(0);
    expect(exerciseCredit(300)).toBe(0);
  });
  it("applies a share and rounds", () => {
    expect(exerciseCredit(301, 0.5)).toBe(151);
    expect(exerciseCredit(300, 1)).toBe(300);
  });
  it("never exceeds 100% and ignores zero/negative input", () => {
    expect(exerciseCredit(300, 2)).toBe(300);
    expect(exerciseCredit(0, 1)).toBe(0);
    expect(exerciseCredit(-50, 1)).toBe(0);
  });
});

describe("totalBurned", () => {
  it("sums and rounds, accepting numeric strings", () => {
    expect(totalBurned([{ kcal: 120.4 }, { kcal: "80.3" as unknown as number }])).toBe(201);
    expect(totalBurned([])).toBe(0);
  });
});

describe("waterProgress", () => {
  it("sums the adds and computes the fraction", () => {
    expect(waterProgress([{ ml: 250 }, { ml: 500 }], 2000)).toEqual({ ml: 750, goalMl: 2000, fraction: 0.375, reached: false });
  });
  it("caps the fraction at 1 once the goal is reached", () => {
    expect(waterProgress([{ ml: 1500 }, { ml: 1000 }], 2000)).toEqual({ ml: 2500, goalMl: 2000, fraction: 1, reached: true });
  });
  it("is empty with no logs", () => {
    expect(waterProgress([], 2000)).toEqual({ ml: 0, goalMl: 2000, fraction: 0, reached: false });
  });
});

describe("water units", () => {
  it("always shows water in ml with 250/500 ml buttons", () => {
    expect(WATER_UNIT).toBe("ml");
    expect(WATER_PRESETS[WATER_UNIT]).toEqual([250, 500]);
  });
  it("converts fl oz both ways", () => {
    expect(toMl(8, "oz")).toBe(237);
    expect(displayWater(237, "oz")).toBe(8);
    expect(displayWater(2000, "oz")).toBe(67.6);
  });
  it("keeps ml as whole numbers", () => {
    expect(toMl(250, "ml")).toBe(250);
    expect(displayWater(250.4, "ml")).toBe(250);
  });
});
