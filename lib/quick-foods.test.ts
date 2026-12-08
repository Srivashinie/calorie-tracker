import { describe, expect, it } from "vitest";
import { amountLabel, foodKey, recentFoods, type QuickFood } from "./quick-foods";

const f = (name: string, kcal: number, quantity: number | null = null, unit: string | null = null): QuickFood => ({
  name,
  quantity,
  unit,
  kcal,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
  source: "manual",
});

describe("foodKey", () => {
  it("ignores case and surrounding spaces in name and unit", () => {
    expect(foodKey(f(" Banana ", 0, 1, "Piece"))).toBe(foodKey(f("banana", 0, 1, "piece")));
  });
  it("treats different amounts as different foods", () => {
    expect(foodKey(f("rice", 0, 100, "g"))).not.toBe(foodKey(f("rice", 0, 250, "g")));
  });
  it("treats 100 and '100.00' (numeric from the DB) as the same amount", () => {
    expect(foodKey({ name: "rice", quantity: "100.00" as unknown as number, unit: "g" })).toBe(foodKey(f("rice", 0, 100, "g")));
  });
});

describe("recentFoods", () => {
  it("keeps the newest copy of each food, newest first", () => {
    const rows = [f("Banana", 105), f("Oats", 150, 40, "g"), f("banana", 99), f("Oats", 300, 80, "g")];
    expect(recentFoods(rows, []).map((r) => [r.name, r.kcal])).toEqual([
      ["Banana", 105],
      ["Oats", 150],
      ["Oats", 300],
    ]);
  });
  it("leaves out foods that are favourites (by name, any case)", () => {
    expect(recentFoods([f("Banana", 105), f("Toast", 80)], [{ name: "BANANA" }]).map((r) => r.name)).toEqual(["Toast"]);
  });
  it("caps the list", () => {
    const rows = Array.from({ length: 20 }, (_, i) => f(`Food ${i}`, i));
    expect(recentFoods(rows, [], 12)).toHaveLength(12);
    expect(recentFoods(rows, [], 12)[0].name).toBe("Food 0");
  });
  it("converts numeric strings from the database to numbers", () => {
    const fromDb = { ...f("Egg", 0), kcal: "78.5", quantity: "2.00", protein_g: "6.3" } as unknown as QuickFood;
    const [egg] = recentFoods([fromDb], []);
    expect(egg).toMatchObject({ kcal: 78.5, quantity: 2, protein_g: 6.3 });
  });
  it("is empty with no rows", () => {
    expect(recentFoods([], [])).toEqual([]);
  });
});

describe("amountLabel", () => {
  it("formats amount and unit", () => {
    expect(amountLabel({ quantity: 250, unit: "g" })).toBe("250 g");
    expect(amountLabel({ quantity: 2, unit: null })).toBe("2");
    expect(amountLabel({ quantity: null, unit: null })).toBe("");
  });
});
