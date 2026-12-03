import { afterEach, describe, expect, it, vi } from "vitest";
import { getMealParser } from "./index";
import { ParserError } from "./types";
import { cleanParseResult, normalizeMealText } from "./validate";

const egg = {
  name: "Scrambled eggs",
  quantity: 2,
  unit: "large egg",
  kcal: 181.6,
  protein_g: 12.18,
  carbs_g: 2.04,
  fat_g: 13.46,
  confidence: "high",
  assumptions: "",
};

describe("cleanParseResult", () => {
  it("accepts a well-formed answer and rounds numbers", () => {
    expect(cleanParseResult({ items: [egg] })).toEqual([
      { ...egg, kcal: 182, protein_g: 12.2, carbs_g: 2, fat_g: 13.5 },
    ]);
  });

  it("returns an empty list when the AI found no food", () => {
    expect(cleanParseResult({ items: [] })).toEqual([]);
  });

  it("drops malformed items but keeps the good ones", () => {
    const result = cleanParseResult({
      items: [
        egg,
        { ...egg, name: "" }, // empty name
        { ...egg, kcal: -50 }, // negative
        { ...egg, confidence: "very sure" }, // bad enum
        { name: "Toast" }, // missing fields
        "not an object",
      ],
    });
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Scrambled eggs");
  });

  it("throws ParserError('invalid') when the overall shape is wrong", () => {
    for (const bad of [null, "text", { foods: [] }, { items: "eggs" }]) {
      expect(() => cleanParseResult(bad)).toThrowError(ParserError);
    }
  });

  it("rejects absurd answers (more than 20 items)", () => {
    expect(() => cleanParseResult({ items: Array(21).fill(egg) })).toThrowError(ParserError);
  });
});

describe("normalizeMealText", () => {
  it("ignores case, extra spaces, comma spacing and trailing punctuation", () => {
    expect(normalizeMealText("  2 Eggs ,toast   with BUTTER. ")).toBe("2 eggs, toast with butter");
    expect(normalizeMealText("2 eggs, toast with butter")).toBe("2 eggs, toast with butter");
    expect(normalizeMealText("Black coffee!!")).toBe("black coffee");
  });
});

describe("getMealParser", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("throws a config error when the Gemini key is missing or a placeholder", () => {
    vi.stubEnv("LLM_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "your-gemini-api-key");
    expect(() => getMealParser()).toThrowError(/GEMINI_API_KEY/);
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(() => getMealParser()).toThrowError(/GEMINI_API_KEY/);
  });

  it("throws a config error for an unknown provider", () => {
    vi.stubEnv("LLM_PROVIDER", "nope");
    expect(() => getMealParser()).toThrowError(/isn't supported/);
  });

  it("builds a Gemini parser with the default or configured model (no network call)", () => {
    vi.stubEnv("LLM_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "");
    expect(getMealParser().id).toBe("gemini:gemini-3.8-flash");
    vi.stubEnv("GEMINI_MODEL", "gemini-custom");
    expect(getMealParser().id).toBe("gemini:gemini-custom");
  });
});
