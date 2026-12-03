-- 0005_food_table_source.sql: allow food entries calculated from the built-in food table.
-- Run once in Supabase → SQL Editor → New query → paste → Run (after 0004).
-- source: 'manual' (typed by hand) | 'ai' (LLM estimate) | 'table' (built-in food table)

alter table public.food_entries drop constraint if exists food_entries_source_check;

alter table public.food_entries
  add constraint food_entries_source_check check (source in ('manual', 'ai', 'table'));
