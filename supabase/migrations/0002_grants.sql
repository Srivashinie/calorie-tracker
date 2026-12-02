-- 0002_grants.sql: give signed-in users table-level access.
-- Run once in Supabase → SQL Editor → New query → paste → Run.
--
-- Newer Supabase projects don't automatically grant table privileges to the API roles, so
-- without this every query fails with "42501 permission denied for table …".
-- Only `authenticated` (signed-in users) is granted; `anon` (signed-out) gets nothing.
-- The Row Level Security policies from 0001 still restrict each user to their own rows.

grant usage on schema public to authenticated;

grant select, insert, update, delete
  on public.profiles, public.food_entries, public.weight_logs
  to authenticated;
