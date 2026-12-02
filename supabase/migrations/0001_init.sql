-- 0001_init.sql: core schema for the calorie tracker.
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- All data is stored in metric units. Every table is protected by Row Level Security
-- so a signed-in user can only ever see and change their own rows.

-- ── Helper: keep updated_at current ──────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── profiles: one row per user, created by onboarding ───────────────────────
create table public.profiles (
  id                     uuid primary key references auth.users (id) on delete cascade,
  display_name           text check (char_length(display_name) <= 60),
  sex                    text not null check (sex in ('male', 'female')),
  birth_date             date not null,
  height_cm              numeric(5, 1) not null check (height_cm between 100 and 250),
  weight_kg              numeric(5, 1) not null check (weight_kg between 30 and 300),
  activity_level         text not null check (activity_level in
                           ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  goal                   text not null check (goal in ('lose', 'maintain', 'gain')),
  goal_rate_kg_per_week  numeric(3, 2) not null default 0 check (goal_rate_kg_per_week between 0 and 1),
  target_kcal            integer not null check (target_kcal between 800 and 6000),
  target_protein_g       integer not null check (target_protein_g between 0 and 500),
  target_carbs_g         integer not null check (target_carbs_g between 0 and 1000),
  target_fat_g           integer not null check (target_fat_g between 0 and 400),
  unit_system            text not null default 'metric' check (unit_system in ('metric', 'imperial')),
  timezone               text not null default 'UTC',
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ── food_entries: one row per logged food item ──────────────────────────────
create table public.food_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date  date not null,  -- the user's LOCAL date (from profiles.timezone), not UTC
  meal        text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  raw_text    text,           -- what the user typed (for AI entries)
  name        text not null check (char_length(name) between 1 and 200),
  quantity    numeric(8, 2),
  unit        text,
  kcal        numeric(7, 1) not null check (kcal between 0 and 10000),
  protein_g   numeric(6, 1) not null default 0 check (protein_g >= 0),
  carbs_g     numeric(6, 1) not null default 0 check (carbs_g >= 0),
  fat_g       numeric(6, 1) not null default 0 check (fat_g >= 0),
  source      text not null default 'manual' check (source in ('manual', 'ai')),
  created_at  timestamptz not null default now()
);

create index food_entries_user_date_idx on public.food_entries (user_id, entry_date);

-- ── weight_logs: at most one weigh-in per user per day ──────────────────────
create table public.weight_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date    date not null,
  weight_kg   numeric(5, 1) not null check (weight_kg between 30 and 300),
  created_at  timestamptz not null default now(),
  unique (user_id, log_date)
);

-- ── Row Level Security: owner-only access on every table ────────────────────
alter table public.profiles     enable row level security;
alter table public.food_entries enable row level security;
alter table public.weight_logs  enable row level security;

create policy "Owner has full access" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Owner has full access" on public.food_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Owner has full access" on public.weight_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
