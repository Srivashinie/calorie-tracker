"use client";

import { useEffect, useState, useTransition } from "react";
import { addParsedEntries, deleteFoodEntries } from "@/app/food-actions";
import { parseMeal, type ParsedFood } from "@/app/parse-actions";
import { MEAL_LABELS, type Meal } from "@/lib/totals";

const input =
  "w-full min-w-0 rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-sm outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";

const UNDO_SECONDS = 10;

/** Editable copy of a parsed item (strings so the user can type freely). */
interface Row {
  key: number;
  source: ParsedFood["source"];
  name: string;
  quantity: string;
  unit: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  confidence: ParsedFood["confidence"];
  assumptions: string;
}

const toRow = (it: ParsedFood, key: number): Row => ({
  key,
  source: it.source,
  name: it.name,
  quantity: String(it.quantity),
  unit: it.unit,
  kcal: String(it.kcal),
  protein: String(it.protein_g),
  carbs: String(it.carbs_g),
  fat: String(it.fat_g),
  confidence: it.confidence,
  assumptions: it.assumptions,
});

const n = (v: string) => (v.trim() === "" ? 0 : Number(v));
const opt = (v: string) => (v.trim() === "" ? undefined : Number(v));

/** Row → payload for addParsedEntries. */
const toEntry = (r: Row) => ({
  source: r.source,
  name: r.name,
  kcal: Number(r.kcal.trim() === "" ? NaN : r.kcal),
  proteinG: opt(r.protein),
  carbsG: opt(r.carbs),
  fatG: opt(r.fat),
  quantity: opt(r.quantity) || undefined, // 0 → no amount
  unit: r.unit.trim() || undefined,
});

/** Food-table items are exact calculations; AI items only when the AI is confident. */
const isSure = (it: ParsedFood) => it.source === "table" || it.confidence === "high";

const CONFIDENCE_STYLE: Record<Row["confidence"], string> = {
  high: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  medium: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  low: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
};

interface Added {
  ids: string[];
  kcal: number;
  count: number;
  meal: Meal;
}

/**
 * Plain-English food entry: describe → food table / AI →
 * sure results are added immediately (with Undo); uncertain ones go to an editable preview.
 */
export function SmartAdd({
  entryDate,
  meal,
  onFallback,
}: {
  entryDate: string;
  meal: Meal;
  /** Switch the parent to manual entry; a non-empty message is shown as a notice. */
  onFallback: (message: string) => void;
}) {
  const [text, setText] = useState("");
  const [parsedText, setParsedText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [cached, setCached] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** True when the last parse failed temporarily → offer "Try again". */
  const [canRetry, setCanRetry] = useState(false);
  const [added, setAdded] = useState<Added | null>(null);
  const [parsing, startParse] = useTransition();
  const [saving, startSave] = useTransition();
  const [undoing, startUndo] = useTransition();

  // Hide the "Added … · Undo" banner after a few seconds.
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(null), UNDO_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [added]);

  async function save(source: Row[], description: string): Promise<boolean> {
    const result = await addParsedEntries({ entryDate, meal, rawText: description, items: source.map(toEntry) });
    if (!result.ok) {
      setError(result.message);
      return false;
    }
    setAdded({ ids: result.ids, kcal: source.reduce((s, r) => s + n(r.kcal), 0), count: source.length, meal });
    return true;
  }

  function parse() {
    setError(null);
    setNotice(null);
    setCanRetry(false);
    setAdded(null);
    const description = text.trim();
    startParse(async () => {
      const result = await parseMeal(description);
      if (!result.ok) {
        // AI can't be used for a while (no key, free quota, daily limit) → switch to Manual.
        if (result.kind === "config" || result.kind === "quota" || result.kind === "limit") {
          onFallback(result.message);
          return;
        }
        // Temporary problem → stay here, keep the text, offer a retry.
        setError(result.message);
        setCanRetry(result.kind === "unavailable" || result.kind === "invalid");
        return;
      }
      if (result.items.length === 0) {
        setError("Couldn't find any food in that. Try e.g. \"250g rice, 100g chicken\" or \"2 eggs and toast\".");
        return;
      }

      const newRows = result.items.map(toRow);
      setNotice(result.notice ?? null);
      setParsedText(description);
      setCached(result.cached);

      if (result.items.every(isSure)) {
        // Confident → add straight to the log, offer Undo.
        if (await save(newRows, description)) setText("");
        else setRows(newRows); // save failed → let the user review and retry
        return;
      }
      setRows(newRows);
    });
  }

  function undo() {
    if (!added) return;
    const ids = added.ids;
    startUndo(async () => {
      const result = await deleteFoodEntries(ids);
      if (result.ok) {
        setAdded(null);
        setText(parsedText); // put the description back so it can be edited and re-sent
      } else {
        setError(result.message);
      }
    });
  }

  function update(key: number, field: keyof Row, value: string) {
    setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, [field]: value } : r)) ?? null);
  }

  function remove(key: number) {
    setRows((rs) => {
      const next = rs?.filter((r) => r.key !== key) ?? [];
      return next.length ? next : null;
    });
  }

  function addAll() {
    if (!rows) return;
    setError(null);
    startSave(async () => {
      if (await save(rows, parsedText)) {
        setRows(null);
        setText("");
        setNotice(null);
      }
    });
  }

  const total = rows?.reduce((sum, r) => sum + (Number.isFinite(n(r.kcal)) ? n(r.kcal) : 0), 0) ?? 0;

  const banners = (
    <>
      {added && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          <span>
            ✓ Added {Math.round(added.kcal)} kcal to {MEAL_LABELS[added.meal]}
            {added.count > 1 ? ` (${added.count} items)` : ""}
          </span>
          <button type="button" onClick={undo} disabled={undoing} className="font-medium underline disabled:opacity-50">
            {undoing ? "Undoing…" : "Undo"}
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-amber-50 p-2.5 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {notice}
        </p>
      )}
    </>
  );

  if (rows) {
    return (
      <div className="space-y-3">
        {banners}
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate text-zinc-500">“{parsedText}”</span>
          {cached && <span className="shrink-0 text-xs text-zinc-400">from cache</span>}
        </div>

        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.key} className="space-y-1.5 rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-900">
              <div className="flex items-center gap-2">
                <input className={`${input} font-medium`} value={r.name} aria-label="Food name"
                  onChange={(e) => update(r.key, "name", e.target.value)} />
                {r.source === "table" ? (
                  <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800 dark:bg-sky-950 dark:text-sky-200"
                    title="Calculated from the built-in food table">
                    table
                  </span>
                ) : (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${CONFIDENCE_STYLE[r.confidence]}`}
                    title="AI estimate: how confident the AI is">
                    AI · {r.confidence}
                  </span>
                )}
                <button type="button" onClick={() => remove(r.key)} aria-label={`Remove ${r.name}`}
                  className="shrink-0 rounded-md px-2 py-1 text-zinc-400 hover:text-red-600">✕</button>
              </div>
              <div className="grid grid-cols-[3.5rem_1fr_4.5rem] gap-1.5">
                <input className={input} inputMode="decimal" value={r.quantity} aria-label="Amount"
                  onChange={(e) => update(r.key, "quantity", e.target.value)} />
                <input className={input} value={r.unit} aria-label="Unit" maxLength={30}
                  onChange={(e) => update(r.key, "unit", e.target.value)} />
                <input className={`${input} text-right`} inputMode="decimal" value={r.kcal} aria-label="Calories"
                  onChange={(e) => update(r.key, "kcal", e.target.value)} />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-xs text-zinc-500">
                {([["protein", "P"], ["carbs", "C"], ["fat", "F"]] as const).map(([f, label]) => (
                  <label key={f} className="flex items-center gap-1">
                    {label}
                    <input className={input} inputMode="decimal" value={r[f]} aria-label={`${f} grams`}
                      onChange={(e) => update(r.key, f, e.target.value)} />
                    g
                  </label>
                ))}
              </div>
              {r.assumptions && <p className="text-xs text-zinc-500">{r.assumptions}</p>}
            </li>
          ))}
        </ul>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-2">
          <button type="button" disabled={saving} onClick={() => { setRows(null); setError(null); setNotice(null); }}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
            Cancel
          </button>
          <button type="button" disabled={saving} onClick={addAll}
            className="flex-1 rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
            {saving ? "Adding…" : `Add ${Math.round(total)} kcal to ${MEAL_LABELS[meal]}`}
          </button>
        </div>
        <p className="text-xs text-zinc-400">Some estimates are uncertain. Check and edit before adding.</p>
      </div>
    );
  }

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); parse(); }}>
      {banners}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (text.trim() && !parsing) parse(); }
        }}
        rows={2}
        maxLength={500}
        placeholder="e.g. 250g rice, 100g chicken  ·  or  2 eggs and toast with butter"
        aria-label="Describe what you ate"
        className="w-full resize-none rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100"
      />
      {error && (
        <div role="alert" className="space-y-1 text-sm text-red-600">
          <p>{error}</p>
          {canRetry && (
            <button type="button" onClick={() => onFallback("")} className="text-zinc-500 underline">
              Use Manual entry instead
            </button>
          )}
        </div>
      )}
      <button type="submit" disabled={parsing || !text.trim()}
        className="w-full rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
        {parsing ? "Calculating…" : canRetry ? "Try again" : "Add food"}
      </button>
      <p className="text-xs text-zinc-400">
        Amounts like &quot;250g rice&quot; are calculated instantly and added right away (with Undo). Anything else is
        estimated by AI.
      </p>
    </form>
  );
}
