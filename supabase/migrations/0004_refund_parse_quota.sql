-- 0004_refund_parse_quota.sql: give back a daily AI parse when the AI call failed.
-- Run once in Supabase → SQL Editor → New query → paste → Run (after 0003).

create or replace function public.refund_parse_quota(p_date date)
returns void
language plpgsql
security invoker   -- RLS applies: users can only change their own counter
set search_path = ''
as $$
begin
  update public.parse_usage
     set count = count - 1
   where user_id = auth.uid()
     and usage_date = p_date
     and count > 0;
end;
$$;

revoke execute on function public.refund_parse_quota(date) from public, anon;
grant execute on function public.refund_parse_quota(date) to authenticated;
