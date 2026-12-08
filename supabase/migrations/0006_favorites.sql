-- 0006_favorites.sql: saved favourite foods for one-tap logging.
-- Run once in Supabase → SQL Editor → New query → paste → Run (after 0005).
--
-- One favourite per food name per user (case-insensitive, via the generated name_key column),
-- so favouriting the same name again replaces its stored values (upsert on user_id,name_key).

create table public.favorite_foods (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 200),
  name_key    text generated always as (lower(btrim(name))) stored,
  quantity    numeric(8, 2),
  unit        text check (char_length(unit) <= 30),
  kcal        numeric(7, 1) not null check (kcal between 0 and 10000),
  protein_g   numeric(6, 1) not null default 0 check (protein_g >= 0),
  carbs_g     numeric(6, 1) not null default 0 check (carbs_g >= 0),
  fat_g       numeric(6, 1) not null default 0 check (fat_g >= 0),
  source      text not null default 'manual' check (source in ('manual', 'ai', 'table')),
  created_at  timestamptz not null default now(),
  unique (user_id, name_key)
);

alter table public.favorite_foods enable row level security;

create policy "Owner has full access" on public.favorite_foods
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- This project doesn't auto-grant new tables to the API roles (see 0002). Never grant to anon.
grant select, insert, update, delete on public.favorite_foods to authenticated;
