-- 0007_water_exercise.sql: water intake and exercise logging.
-- Run once in Supabase → SQL Editor → New query → paste → Run (after 0006).
-- Amounts are metric (ml, kcal). entry dates are the user's LOCAL date, like food_entries.

-- ── Daily water goal on the profile ─────────────────────────────────────────
alter table public.profiles
  add column water_goal_ml integer not null default 2000 check (water_goal_ml between 500 and 10000);

-- ── water_logs: one row per "add" (so Undo can remove the most recent one) ──
create table public.water_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date    date not null,
  ml          integer not null check (ml between 1 and 2000),
  created_at  timestamptz not null default now()
);

create index water_logs_user_date_idx on public.water_logs (user_id, log_date);

-- ── exercise_entries: one row per activity ──────────────────────────────────
create table public.exercise_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date  date not null,
  name        text not null check (char_length(name) between 1 and 100),
  minutes     integer check (minutes between 1 and 1440),
  kcal        numeric(6, 1) not null check (kcal between 0 and 5000),
  created_at  timestamptz not null default now()
);

create index exercise_entries_user_date_idx on public.exercise_entries (user_id, entry_date);

-- ── Row Level Security: owner-only access ───────────────────────────────────
alter table public.water_logs       enable row level security;
alter table public.exercise_entries enable row level security;

create policy "Owner has full access" on public.water_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Owner has full access" on public.exercise_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- This project doesn't auto-grant new tables to the API roles (see 0002). Never grant to anon.
grant select, insert, update, delete on public.water_logs, public.exercise_entries to authenticated;
