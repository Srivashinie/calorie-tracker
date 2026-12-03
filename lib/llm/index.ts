import { createGeminiParser, DEFAULT_GEMINI_MODEL } from "./gemini";
import { ParserError, type MealParser } from "./types";

export { cleanParseResult, normalizeMealText, MAX_MEAL_TEXT } from "./validate";
export { ParserError, type ParsedItem, type MealParser } from "./types";

/** Empty or still the .env.example placeholder. */
function isUnset(value: string | undefined): value is undefined {
  return !value || value.startsWith("your-");
}

/**
 * Picks the meal parser from LLM_PROVIDER (default "gemini").
 * Server-only: reads secret API keys from process.env.
 * To add a provider: write lib/llm/<name>.ts returning a MealParser, then add a case here.
 */
export function getMealParser(): MealParser {
  const provider = (process.env.LLM_PROVIDER ?? "gemini").trim().toLowerCase();

  switch (provider) {
    case "gemini": {
      const key = process.env.GEMINI_API_KEY;
      if (isUnset(key)) throw new ParserError("config", "GEMINI_API_KEY is not set in .env.local.");
      return createGeminiParser({
        apiKey: key,
        model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
        fallbackModel: process.env.GEMINI_FALLBACK_MODEL?.trim() || undefined,
      });
    }
    default:
      throw new ParserError("config", `LLM provider "${provider}" isn't supported yet.`);
  }
}
