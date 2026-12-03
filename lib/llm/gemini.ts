import { ApiError, GoogleGenAI } from "@google/genai";
import { PARSE_JSON_SCHEMA, SYSTEM_PROMPT } from "./prompt";
import { ParserError, type MealParser } from "./types";

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

/** Waits before each retry of a temporary failure (so at most 3 attempts per model). */
export const RETRY_DELAYS_MS = [1000, 2000];

/** One raw call to the model; returns the response text. Injectable for tests. */
export type GenerateFn = (model: string, text: string) => Promise<string | undefined>;

export interface GeminiParserOptions {
  apiKey: string;
  model?: string;
  /** Tried once if `model` is still overloaded after all retries. */
  fallbackModel?: string;
  /** Test hooks. */
  generate?: GenerateFn;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Meal parser backed by the Google Gemini API (free tier via Google AI Studio). */
export function createGeminiParser(options: GeminiParserOptions): MealParser {
  const model = options.model || DEFAULT_GEMINI_MODEL;
  const fallbackModel = options.fallbackModel && options.fallbackModel !== model ? options.fallbackModel : undefined;
  const sleep = options.sleep ?? defaultSleep;
  const generate = options.generate ?? sdkGenerate(options.apiKey);

  /** Calls one model, retrying temporary failures with backoff. */
  async function callWithRetry(m: string, text: string): Promise<string | undefined> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await generate(m, text);
      } catch (err) {
        if (isTransient(err) && attempt < RETRY_DELAYS_MS.length) {
          const wait = RETRY_DELAYS_MS[attempt];
          console.warn(`[llm:gemini] ${m} temporarily unavailable (${statusOf(err)}), retrying in ${wait / 1000}s…`);
          await sleep(wait);
          continue;
        }
        throw err;
      }
    }
  }

  return {
    id: `gemini:${model}`,
    async parse(text: string) {
      let responseText: string | undefined;
      try {
        responseText = await callWithRetry(model, text);
      } catch (err) {
        if (!(fallbackModel && isTransient(err))) throw toParserError(err);
        console.warn(`[llm:gemini] ${model} still unavailable, trying fallback model ${fallbackModel}`);
        try {
          responseText = await generate(fallbackModel, text);
        } catch (fallbackErr) {
          throw toParserError(fallbackErr);
        }
      }

      if (!responseText) throw new ParserError("invalid", "The AI returned an empty answer.");
      try {
        return JSON.parse(responseText);
      } catch {
        throw new ParserError("invalid", "The AI returned malformed JSON.");
      }
    },
  };
}

function sdkGenerate(apiKey: string): GenerateFn {
  const ai = new GoogleGenAI({ apiKey });
  return async (model, text) => {
    const response = await ai.models.generateContent({
      model,
      contents: text,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema: PARSE_JSON_SCHEMA,
      },
    });
    return response.text;
  };
}

function statusOf(err: unknown): string {
  return err instanceof ApiError ? String(err.status) : "network";
}

/** Overloaded/server errors and network failures are worth retrying; 4xx (incl. 429) are not. */
export function isTransient(err: unknown): boolean {
  if (err instanceof ApiError) return err.status === 500 || err.status === 503 || err.status === 504;
  return !(err instanceof ParserError); // fetch/network failures
}

function toParserError(err: unknown): ParserError {
  if (err instanceof ParserError) return err;
  if (err instanceof ApiError) {
    console.error("[llm:gemini] API error", { status: err.status, message: err.message });
    if (err.status === 429) return new ParserError("quota", "Gemini rate limit or free quota reached.");
    if (err.status === 400 && /api key/i.test(err.message)) {
      return new ParserError("config", "The Gemini API key is invalid.");
    }
    if (err.status === 401 || err.status === 403) {
      return new ParserError("config", "The Gemini API key was rejected.");
    }
    if (err.status === 404) return new ParserError("config", "The Gemini model name wasn't found.");
    return new ParserError("unavailable", `Gemini error (${err.status}).`);
  }
  console.error("[llm:gemini] request failed", err);
  return new ParserError("unavailable", "Couldn't reach Gemini.");
}
