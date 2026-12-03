import { z } from "zod";

/**
 * The provider-neutral contract every meal parser must satisfy.
 * Providers return raw JSON; `cleanParseResult` (validate.ts) turns it into ParsedItem[].
 */

export const CONFIDENCE = ["low", "medium", "high"] as const;

export const parsedItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  quantity: z.number().min(0).max(100000),
  unit: z.string().trim().max(30),
  kcal: z.number().min(0).max(5000),
  protein_g: z.number().min(0).max(500),
  carbs_g: z.number().min(0).max(1000),
  fat_g: z.number().min(0).max(500),
  confidence: z.enum(CONFIDENCE),
  assumptions: z.string().trim().max(300),
});

export const parseResultSchema = z.object({
  items: z.array(z.unknown()).max(20),
});

export type ParsedItem = z.infer<typeof parsedItemSchema>;

export interface MealParser {
  /** Short provider id stored with cached results, e.g. "gemini:gemini-3.8-flash". */
  readonly id: string;
  /** Returns the provider's raw JSON (unvalidated). Throws ParserError on failure. */
  parse(text: string): Promise<unknown>;
}

export type ParserErrorKind =
  | "config" // missing/invalid API key or unknown provider
  | "quota" // provider rate limit / free-tier quota exhausted
  | "unavailable" // network or provider error
  | "invalid"; // provider answered with something unusable

export class ParserError extends Error {
  constructor(
    readonly kind: ParserErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "ParserError";
  }
}
