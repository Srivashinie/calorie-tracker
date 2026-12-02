import { describe, expect, it } from "vitest";
import { groupByMeal, mealForHour, remaining, sumTotals, type Meal } from "./totals";

const e = (meal: Meal, kcal: number, p = 0, c = 0, f = 0) => ({
  meal,
  kcal,
  protein_g: p,
  carbs_g: c,
  fat_g: f,
});

describe("sumTotals", () => {
  it("is all zeros for no entries", () => {
    expect(sumTotals([])).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
  it("adds calories and macros", () => {
    expect(sumTotals([e("breakfast", 105, 1.3, 27, 0.4), e("lunch", 450.5, 30, 40, 18)])).toEqual({
      kcal: 555.5,
      proteinG: 31.3,
      carbsG: 67,
      fatG: 18.4,
    });
  });
  it("avoids floating-point noise (0.1 + 0.2)", () => {
    expect(sumTotals([e("snack", 0.1), e("snack", 0.2)]).kcal).toBe(0.3);
  });
  it("accepts numeric strings from the database", () => {
    const fromDb = { meal: "snack" as Meal, kcal: "100.5", protein_g: "2", carbs_g: "3", fat_g: "4" };
    expect(sumTotals([fromDb as unknown as ReturnType<typeof e>]).kcal).toBe(100.5);
  });
});

describe("groupByMeal", () => {
  it("returns all four meals in order, including empty ones", () => {
    const groups = groupByMeal([e("dinner", 600), e("breakfast", 300), e("dinner", 100)]);
    expect(groups.map((g) => g.meal)).toEqual(["breakfast", "lunch", "dinner", "snack"]);
    expect(groups.map((g) => g.entries.length)).toEqual([1, 0, 2, 0]);
    expect(groups[2].totals.kcal).toBe(700);
  });
});

describe("remaining", () => {
  it("is positive when under target and negative when over", () => {
    expect(remaining(2210, 970)).toBe(1240);
    expect(remaining(2000, 2150.4)).toBe(-150);
  });
});

describe("mealForHour", () => {
  it("maps the local hour to a sensible default meal", () => {
    expect(mealForHour(7)).toBe("breakfast");
    expect(mealForHour(12)).toBe("lunch");
    expect(mealForHour(18)).toBe("dinner");
    expect(mealForHour(22)).toBe("snack");
  });
});
