/**
 * Deterministic parser for amount-based descriptions, e.g.
 *   "250g of rice 100g of chicken", "2 eggs and 30 g oats", "rice 150g", "1 kg watermelon"
 * Every part it understands is calculated from the built-in food table (no LLM).
 * Parts it can't match are returned as `unmatched` so the caller can send just those to the LLM.
 */
import type { ParsedItem } from "../llm/types";
import { FOOD_BY_ALIAS, type Food } from "./table";

export interface QuickParseResult {
  items: ParsedItem[];
  /** Original text of each part that wasn't understood (in order). */
  unmatched: string[];
}

/** Unit word → [kind, multiplier to grams/ml]. "count" = pieces. */
const UNITS: Record<string, ["mass" | "volume" | "count", number]> = {
  g: ["mass", 1], gm: ["mass", 1], gms: ["mass", 1], gr: ["mass", 1], gram: ["mass", 1], grams: ["mass", 1],
  gramme: ["mass", 1], grammes: ["mass", 1],
  kg: ["mass", 1000], kgs: ["mass", 1000], kilo: ["mass", 1000], kilos: ["mass", 1000], kilogram: ["mass", 1000],
  kilograms: ["mass", 1000],
  oz: ["mass", 28.35], ounce: ["mass", 28.35], ounces: ["mass", 28.35],
  lb: ["mass", 453.6], lbs: ["mass", 453.6], pound: ["mass", 453.6], pounds: ["mass", 453.6],
  ml: ["volume", 1], millilitre: ["volume", 1], millilitres: ["volume", 1], milliliter: ["volume", 1],
  milliliters: ["volume", 1],
  l: ["volume", 1000], ltr: ["volume", 1000], litre: ["volume", 1000], litres: ["volume", 1000],
  liter: ["volume", 1000], liters: ["volume", 1000],
  slice: ["count", 1], slices: ["count", 1], piece: ["count", 1], pieces: ["count", 1], pc: ["count", 1],
  pcs: ["count", 1], scoop: ["count", 1], scoops: ["count", 1],
};

const UNIT_PATTERN = Object.keys(UNITS)
  .sort((a, b) => b.length - a.length)
  .join("|");

/** A number optionally followed by a unit, e.g. "250g", "1.5 kg", "2". Not "2%" (as in "2% milk"). */
const AMOUNT = new RegExp(`(?<![\\d.])(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?(?![a-z%\\d.])`, "g");

const NUMBER_WORDS: Record<string, string> = {
  a: "1", an: "1", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8",
  nine: "9", ten: "10", half: "0.5", "a half": "0.5",
};

/** Words that don't change the food (dropped only if the full phrase isn't known). */
const NEUTRAL_WORDS = new Set([
  "cooked", "grilled", "boiled", "steamed", "roasted", "baked", "plain", "fresh", "sliced", "chopped", "diced",
  "organic", "skinless", "boneless", "lean", "medium", "large", "small", "of", "the", "some", "my",
]);

/** Splits on commas, semicolons, newlines, "+", "&" and the words "and"/"with"/"plus". */
const SEPARATORS = /\s*(?:,|;|\n|\+|&|\band\b|\bwith\b|\bplus\b)\s*/;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function quickParse(text: string): QuickParseResult {
  const items: ParsedItem[] = [];
  const unmatched: string[] = [];

  for (const segment of splitSegments(text)) {
    const item = parseSegment(segment);
    if (item) items.push(item);
    else unmatched.push(segment);
  }
  return { items, unmatched };
}

/** Separator split, then split further before each amount when one part holds several amounts. */
function splitSegments(text: string): string[] {
  const parts = text
    .toLowerCase()
    .replace(/(\d),(\d)/g, "$1.$2") // "1,5 kg" → "1.5 kg"
    .split(SEPARATORS)
    .map((s) => s.trim())
    .filter(Boolean);

  const out: string[] = [];
  for (const part of parts) {
    const starts = [...part.matchAll(AMOUNT)].map((m) => m.index!);
    // "250g of rice 100g of chicken": two amounts, both amount-first → split before the 2nd.
    if (starts.length > 1 && starts[0] === 0) {
      starts.forEach((start, i) => out.push(part.slice(start, starts[i + 1]).trim()));
    } else {
      out.push(part);
    }
  }
  return out;
}

function parseSegment(original: string): ParsedItem | null {
  let s = ` ${original} `;
  for (const [word, digit] of Object.entries(NUMBER_WORDS)) {
    s = s.replace(new RegExp(`(?<=\\s)${word}(?=\\s)`, "g"), digit);
  }
  s = s.trim();

  const matches = [...s.matchAll(AMOUNT)];
  if (matches.length !== 1) return null; // no amount (let the LLM pick a portion) or ambiguous

  const m = matches[0];
  const before = s.slice(0, m.index).trim();
  const after = s.slice(m.index! + m[0].length).trim();
  const phrase = before && after ? null : before || after; // amount must be first or last
  if (!phrase) return null;

  const foodItem = findFood(phrase);
  if (!foodItem) return null;

  const quantity = Number(m[1]);
  const unitWord = m[2];
  if (!(quantity > 0)) return null;

  let grams: number; // grams or ml, matching food.basis
  let displayUnit: string;
  let pieceNote = "";

  if (!unitWord || UNITS[unitWord][0] === "count") {
    if (!foodItem.piece) return null; // "2 rice" → let the LLM decide
    grams = quantity * foodItem.piece.grams;
    displayUnit = foodItem.piece.label;
    pieceNote = `1 ${foodItem.piece.label} ≈ ${foodItem.piece.grams} g.`;
  } else {
    const [kind, factor] = UNITS[unitWord];
    if (kind === "volume" && foodItem.basis === "g") return null; // "200 ml rice" → unclear
    grams = quantity * factor; // for drinks, g ≈ ml is fine
    // Normalise spellings of the base units ("grams" → "g"); keep kg/oz/lb/l as typed.
    displayUnit = factor === 1 ? (kind === "volume" ? "ml" : "g") : unitWord;
  }

  const k = grams / 100;
  const assumptions = [foodItem.note, pieceNote, `Values per 100 ${foodItem.basis} from the built-in food table.`]
    .filter(Boolean)
    .join(" ");

  return {
    name: foodItem.name,
    quantity: round1(quantity),
    unit: displayUnit,
    kcal: Math.round(foodItem.kcal * k),
    protein_g: round1(foodItem.protein * k),
    carbs_g: round1(foodItem.carbs * k),
    fat_g: round1(foodItem.fat * k),
    confidence: "high",
    assumptions: assumptions.slice(0, 300),
  };
}

/** Exact alias → singular form → without neutral words (each also singularised). */
export function findFood(phrase: string): Food | undefined {
  const clean = phrase
    .replace(/[^a-z0-9%\s]/g, " ")
    .replace(/^(?:of|the)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return undefined;

  const candidates = [clean, singular(clean)];
  const stripped = clean
    .split(" ")
    .filter((w) => !NEUTRAL_WORDS.has(w))
    .join(" ");
  if (stripped && stripped !== clean) candidates.push(stripped, singular(stripped));

  for (const c of candidates) {
    const f = FOOD_BY_ALIAS.get(c);
    if (f) return f;
  }
  return undefined;
}

/** Singularises the last word: berries → berry, potatoes → potato, eggs → egg. */
function singular(phrase: string): string {
  return phrase.replace(/(\w+)$/, (w) => {
    if (w.endsWith("ies") && w.length > 4) return `${w.slice(0, -3)}y`;
    if (/(?:oes|ches|shes|xes)$/.test(w)) return w.slice(0, -2);
    if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) return w.slice(0, -1);
    return w;
  });
}
