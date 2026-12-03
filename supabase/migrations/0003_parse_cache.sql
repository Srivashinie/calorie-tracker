-- 0003_parse_cache.sql: AI meal-parse cache + per-user daily parse limit.
-- Run once in Supabase → SQL Editor → New query → paste → Run (after 0001 and 0002).

-- ── parse_cache: remembers AI results per user, keyed by normalised text ────
-- Re-typing the same description reuses the stored answer instead of calling the AI.
create table public.parse_cache (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text_key    text not null check (char_length(text_key) between 1 and 500),
  items       jsonb not null,
  provider    text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, text_key)
);

-- ── parse_usage: how many AI calls each user made per (local) day ───────────
create table public.parse_usage (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  usage_date  date not null,
  count       integer not null default 0 check (count >= 0),
  primary key (user_id, usage_date)
);

alter table public.parse_cache enable row level security;
alter table public.parse_usage enable row level security;

create policy "Owner has full access" on public.parse_cache
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Owner has full access" on public.parse_usage
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- This project doesn't auto-grant new tables (see 0002), so grant explicitly.
grant select, insert, update, delete on public.parse_cache, public.parse_usage to authenticated;

-- ── consume_parse_quota: atomically count one AI call against today's limit ──
-- Returns true if the call is allowed (and counts it), false if the limit is already reached.
-- SECURITY INVOKER, so RLS still applies: users can only touch their own counter.
create or replace function public.consume_parse_quota(p_date date, p_limit integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_count integer;
begin
  insert into public.parse_usage (user_id, usage_date, count)
  values (auth.uid(), p_date, 1)
  on conflict (user_id, usage_date) do update
    set count = public.parse_usage.count + 1
    where public.parse_usage.count < p_limit
  returning count into new_count;

  return new_count is not null;
end;
$$;

-- Functions are executable by PUBLIC by default; restrict to signed-in users.
revoke execute on function public.consume_parse_quota(date, integer) from public, anon;
grant execute on function public.consume_parse_quota(date, integer) to authenticated;
