import { describe, expect, it } from "vitest";
import { findFood, quickParse } from "./quick-parse";
import { FOODS } from "./table";

const summary = (text: string) => {
  const r = quickParse(text);
  return {
    items: r.items.map((i) => `${i.name}|${i.quantity} ${i.unit}|${i.kcal}`),
    unmatched: r.unmatched,
  };
};

describe("quickParse: the user's example", () => {
  it("250g of rice 100g of chicken → 325 + 165 kcal, nothing left for the AI", () => {
    const r = quickParse("250g of rice 100g of chicken");
    expect(r.unmatched).toEqual([]);
    expect(r.items).toHaveLength(2);
    expect(r.items[0]).toMatchObject({
      name: "Cooked white rice", quantity: 250, unit: "g", kcal: 325,
      protein_g: 6.8, carbs_g: 70.5, fat_g: 0.8, confidence: "high",
    });
    expect(r.items[1]).toMatchObject({
      name: "Chicken breast (cooked)", quantity: 100, unit: "g", kcal: 165,
      protein_g: 31, carbs_g: 0, fat_g: 3.6,
    });
    expect(r.items[0].assumptions).toMatch(/raw rice/);
  });

  it("handles spacing, commas, 'and' and capitals the same way", () => {
    for (const text of ["250 g rice, 100 g chicken", "250g Rice and 100g Chicken", "250 grams of rice + 100 grams of chicken"]) {
      expect(summary(text).items).toEqual(["Cooked white rice|250 g|325", "Chicken breast (cooked)|100 g|165"]);
    }
  });
});

describe("quickParse: amounts and units", () => {
  it("amount after the food", () => {
    expect(summary("rice 150g").items).toEqual(["Cooked white rice|150 g|195"]);
  });
  it("kg, oz and lb convert to grams", () => {
    expect(summary("1 kg watermelon").items).toEqual(["Watermelon|1 kg|300"]);
    expect(summary("4 oz salmon").items).toEqual(["Salmon (cooked)|4 oz|234"]); // 113.4 g
    expect(summary("1.5kg potatoes").items).toEqual(["Boiled potato|1.5 kg|1305"]);
  });
  it("ml and litres for drinks", () => {
    expect(summary("250ml milk").items).toEqual(["Whole milk|250 ml|153"]);
    expect(summary("1 l of orange juice").items).toEqual(["Orange juice|1 l|450"]);
  });
  it("decimal commas", () => {
    expect(summary("0,5 kg rice").items).toEqual(["Cooked white rice|0.5 kg|650"]);
  });
});

describe("quickParse: pieces", () => {
  it("counts use the typical piece weight", () => {
    expect(summary("2 eggs").items).toEqual(["Egg|2 large egg|143"]); // 100 g
    expect(summary("3 slices of bread").items).toEqual(["White bread|3 slice|239"]); // 90 g
    expect(summary("a banana").items).toEqual(["Banana|1 medium banana|105"]);
    expect(summary("two rotis").items).toEqual(["Roti / chapati|2 roti|238"]);
  });
  it("mentions the piece weight in the assumptions", () => {
    expect(quickParse("2 eggs").items[0].assumptions).toMatch(/1 large egg ≈ 50 g/);
  });
  it("leaves counts of foods without a piece size to the AI", () => {
    expect(summary("2 rice").unmatched).toEqual(["2 rice"]);
  });
});

describe("quickParse: food names", () => {
  it("raw vs cooked rice", () => {
    expect(summary("250 g raw rice").items).toEqual(["White rice (raw)|250 g|913"]);
    expect(summary("250 g cooked rice").items).toEqual(["Cooked white rice|250 g|325"]);
  });
  it("plurals and neutral cooking words", () => {
    expect(summary("200g strawberries").items).toEqual(["Strawberries|200 g|64"]);
    expect(summary("150g grilled chicken breast").items).toEqual(["Chicken breast (cooked)|150 g|248"]);
    expect(summary("100g steamed broccoli").items).toEqual(["Broccoli|100 g|34"]);
  });
  it("'2% milk' is a food name, not an amount", () => {
    expect(summary("200 ml 2% milk").items).toEqual(["Low-fat milk (2%)|200 ml|100"]);
  });
  it("regional names", () => {
    expect(findFood("dal")?.id).toBe("dal");
    expect(findFood("chapati")?.id).toBe("roti");
    expect(findFood("curd")?.id).toBe("yogurt");
    expect(findFood("bhindi")?.id).toBe("okra");
  });
});

describe("quickParse: what goes to the AI", () => {
  it("parts without an amount", () => {
    expect(summary("toast with butter")).toEqual({ items: [], unmatched: ["toast", "butter"] });
  });
  it("unknown foods", () => {
    expect(summary("a plate of biryani").unmatched).toEqual(["a plate of biryani"]);
  });
  it("splits a mix: table items calculated, the rest returned unchanged", () => {
    expect(summary("250g rice and a plate of biryani")).toEqual({
      items: ["Cooked white rice|250 g|325"],
      unmatched: ["a plate of biryani"],
    });
  });
  it("ml of a solid food is unclear", () => {
    expect(summary("200 ml rice").unmatched).toEqual(["200 ml rice"]);
  });
  it("empty text", () => {
    expect(quickParse("   ")).toEqual({ items: [], unmatched: [] });
  });
});

describe("food table integrity", () => {
  it("has unique ids and aliases that are lowercase", () => {
    const ids = FOODS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FOODS) for (const a of f.aliases) expect(a).toBe(a.toLowerCase().trim());
  });

  it("no alias points to two different foods", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const f of FOODS) {
      for (const a of f.aliases) {
        if (seen.has(a) && seen.get(a) !== f.id) clashes.push(`${a}: ${seen.get(a)} vs ${f.id}`);
        seen.set(a, f.id);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("macro calories roughly match each food's kcal (4/4/9 rule)", () => {
    const off = FOODS.filter((f) => !f.alcohol)
      .map((f) => ({ id: f.id, kcal: f.kcal, fromMacros: Math.round(f.protein * 4 + f.carbs * 4 + f.fat * 9) }))
      .filter((x) => Math.abs(x.fromMacros - x.kcal) > Math.max(20, x.kcal * 0.18));
    expect(off).toEqual([]);
  });

  it("values are within physical limits", () => {
    for (const f of FOODS) {
      expect(f.kcal).toBeGreaterThanOrEqual(0);
      expect(f.kcal).toBeLessThanOrEqual(900);
      expect(f.protein + f.carbs + f.fat).toBeLessThanOrEqual(101);
    }
  });
});
