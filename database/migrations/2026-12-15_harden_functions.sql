-- Herbixe — harden database functions (Supabase security advisor warnings)
-- Date: 2026-12-15
--
-- Fixes:
--   1. handle_new_user() could be called by anyone through the public API
--      (/rest/v1/rpc/handle_new_user). It is a sign-up trigger only.
--   2. update_updated_at(), refresh_product_rating() and handle_new_user()
--      had no fixed search_path.
--
-- No behaviour change: the triggers keep firing exactly as before.
-- Revoking EXECUTE does not stop a trigger from running (Postgres checks it
-- only when the trigger is created, not when it fires).
--
-- How to run: Supabase → SQL Editor → paste this whole file → Run.
-- It runs as a single transaction: if any statement fails, nothing changes.

begin;

-- 1. Stop public API access to the sign-up trigger function.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2a. handle_new_user already writes to public.profiles by full name,
--     so only the search_path needs fixing.
alter function public.handle_new_user() set search_path = '';

-- 2b. update_updated_at only uses now(), which is always found
--     (pg_catalog is searched even with an empty search_path).
alter function public.update_updated_at() set search_path = '';

-- 2c. refresh_product_rating referred to tables without a schema, so its
--     body is rewritten with public.products / public.reviews. Logic unchanged.
create or replace function public.refresh_product_rating()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.products
  set
    rating       = (select round(avg(rating)::numeric, 1) from public.reviews where product_id = new.product_id),
    review_count = (select count(*) from public.reviews where product_id = new.product_id)
  where id = new.product_id;
  return new;
end;
$$;

commit;

-- Check (optional, run after): all three should show search_path="" and
-- anon_can_execute / authenticated_can_execute false for handle_new_user.
-- select proname, proconfig,
--        has_function_privilege('anon', oid, 'execute')          as anon_can_execute,
--        has_function_privilege('authenticated', oid, 'execute') as authenticated_can_execute
-- from pg_proc
-- where pronamespace = 'public'::regnamespace
--   and proname in ('handle_new_user', 'update_updated_at', 'refresh_product_rating');
