import { parseResultSchema, parsedItemSchema, ParserError, type ParsedItem } from "./types";

export const MAX_MEAL_TEXT = 500;

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Validates a provider's raw JSON and normalises it:
 * - drops individual malformed items (instead of failing the whole parse)
 * - rounds kcal to whole numbers, macros to 1 decimal
 * Throws ParserError("invalid") if the overall shape is wrong.
 */
export function cleanParseResult(raw: unknown): ParsedItem[] {
  const shape = parseResultSchema.safeParse(raw);
  if (!shape.success) throw new ParserError("invalid", "The AI returned an unexpected format.");

  const items: ParsedItem[] = [];
  for (const candidate of shape.data.items) {
    const parsed = parsedItemSchema.safeParse(candidate);
    if (!parsed.success) continue;
    const it = parsed.data;
    items.push({
      ...it,
      quantity: round1(it.quantity),
      kcal: Math.round(it.kcal),
      protein_g: round1(it.protein_g),
      carbs_g: round1(it.carbs_g),
      fat_g: round1(it.fat_g),
    });
  }
  return items;
}

/**
 * Cache key for a description: case-, whitespace- and trailing-punctuation-insensitive.
 * "2 Eggs,  toast." and "2 eggs, toast" share a key.
 */
export function normalizeMealText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .trim()
    .replace(/[.!?\s]+$/, "");
}
