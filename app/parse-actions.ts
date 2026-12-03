"use server";

import { todayIn } from "@/lib/dates";
import { quickParse } from "@/lib/foods/quick-parse";
import {
  cleanParseResult,
  getMealParser,
  MAX_MEAL_TEXT,
  normalizeMealText,
  ParserError,
  type ParsedItem,
} from "@/lib/llm";
import { getProfile, type Profile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

/** A parsed item plus where its numbers came from. */
export type ParsedFood = ParsedItem & { source: "table" | "ai" };

type FailureKind = "input" | "limit" | "config" | "quota" | "unavailable" | "invalid";

export type ParseMealResult =
  | {
      ok: true;
      items: ParsedFood[];
      cached: boolean;
      /** Set when some text couldn't be estimated (AI failed) but table items were found. */
      notice?: string;
    }
  | { ok: false; kind: FailureKind; message: string };

const DAILY_LIMIT = Math.max(1, Number(process.env.PARSE_DAILY_LIMIT) || 50);

const MESSAGES: Record<FailureKind, string> = {
  input: "",
  limit: `You've used today's ${DAILY_LIMIT} AI parses. Use Manual entry until tomorrow.`,
  config: "AI parsing isn't set up yet (check GEMINI_API_KEY). Use Manual entry for now.",
  quota: "The free AI quota is used up for now. Use Manual entry, or try again later.",
  unavailable: "The AI is busy right now (this is usually brief). Try again in a moment, or use Manual entry.",
  invalid: "The AI gave an unusable answer. Try again or rephrase, or use Manual entry.",
};

/**
 * Turns a plain-English description into food items:
 * 1. built-in food table for "<amount> <food>" parts (instant, free)
 * 2. the LLM for whatever is left (cache → daily limit → AI)
 */
export async function parseMeal(text: string): Promise<ParseMealResult> {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return { ok: false, kind: "input", message: "Describe what you ate first." };
  if (trimmed.length > MAX_MEAL_TEXT) {
    return { ok: false, kind: "input", message: `Please keep it under ${MAX_MEAL_TEXT} characters.` };
  }

  const profile = await getProfile(); // also guarantees a signed-in user (RLS)
  if (!profile) return { ok: false, kind: "config", message: "Please finish setting up your profile first." };

  // 1. Built-in food table.
  const quick = quickParse(trimmed);
  const tableItems: ParsedFood[] = quick.items.map((i) => ({ ...i, source: "table" }));
  if (tableItems.length > 0) {
    console.info(`[parse] food table: ${tableItems.length} item(s); ${quick.unmatched.length} part(s) left for the AI`);
  }
  if (quick.unmatched.length === 0 && tableItems.length > 0) {
    return { ok: true, items: tableItems, cached: false };
  }

  // 2. LLM for the rest. If nothing matched, send the full text so the AI keeps the context.
  const aiText = tableItems.length > 0 ? quick.unmatched.join(", ") : trimmed;
  const ai = await parseWithAI(aiText, profile);

  if (!ai.ok) {
    if (tableItems.length === 0) return ai;
    // Keep what the table found; tell the user what's missing.
    return {
      ok: true,
      items: tableItems,
      cached: false,
      notice: `Couldn't estimate "${aiText}" right now. Add it with Manual entry or try again.`,
    };
  }
  return {
    ok: true,
    items: [...tableItems, ...ai.items.map((i): ParsedFood => ({ ...i, source: "ai" }))],
    cached: ai.cached,
  };
}

type AIResult = { ok: true; items: ParsedItem[]; cached: boolean } | { ok: false; kind: FailureKind; message: string };

/** Cache → daily limit → LLM → validation → cache write. Failed calls are refunded. */
async function parseWithAI(text: string, profile: Profile): Promise<AIResult> {
  const supabase = await createClient();
  const key = normalizeMealText(text);

  // Cache hit → free and instant, doesn't count against the daily limit.
  const { data: hit } = await supabase
    .from("parse_cache")
    .select("items")
    .eq("text_key", key)
    .maybeSingle<{ items: unknown }>();
  if (hit) {
    try {
      const items = cleanParseResult({ items: hit.items });
      console.info(`[parse] cache hit: "${key}" (${items.length} items)`);
      return { ok: true, items, cached: true };
    } catch {
      // Stale/corrupt cache row → fall through and re-parse.
    }
  }

  // Count this AI call against today's (local) limit.
  const usageDate = todayIn(profile.timezone);
  const { data: allowed, error: quotaError } = await supabase.rpc("consume_parse_quota", {
    p_date: usageDate,
    p_limit: DAILY_LIMIT,
  });
  if (quotaError) {
    console.error("[parse] quota check failed:", quotaError);
    const hint = quotaError.code === "PGRST202" ? " (has migration 0003 been run?)" : "";
    return { ok: false, kind: "unavailable", message: `Couldn't check your AI usage${hint}.` };
  }
  if (!allowed) return { ok: false, kind: "limit", message: MESSAGES.limit };

  try {
    const parser = getMealParser();
    const started = Date.now();
    const items = cleanParseResult(await parser.parse(text));
    console.info(`[parse] ${parser.id}: "${key}" → ${items.length} items in ${Date.now() - started} ms`);

    if (items.length > 0) {
      const { error } = await supabase.from("parse_cache").upsert({ text_key: key, items, provider: parser.id });
      if (error) console.error("[parse] cache write failed:", error);
    }
    return { ok: true, items, cached: false };
  } catch (err) {
    // The AI call failed, so it shouldn't count against today's limit.
    const { error: refundError } = await supabase.rpc("refund_parse_quota", { p_date: usageDate });
    if (refundError) console.error("[parse] quota refund failed (has migration 0004 been run?):", refundError.message);

    if (err instanceof ParserError) {
      console.error(`[parse] ${err.kind}: ${err.message}`);
      return { ok: false, kind: err.kind, message: MESSAGES[err.kind] };
    }
    console.error("[parse] unexpected error:", err);
    return { ok: false, kind: "unavailable", message: MESSAGES.unavailable };
  }
}
