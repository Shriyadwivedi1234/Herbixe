-- Herbixe — backfill missing customers rows
-- Date: 2026-12-15
--
-- Why: the old /api/signup/welcome upserted a `role` column that
-- public.customers doesn't have, so the insert always failed and most users
-- have no customers row. The new route creates the row on the user's
-- sign-in and sends the welcome email only when it creates the row.
-- Without this backfill, existing users would get a second welcome email.
--
-- RUN THIS BEFORE DEPLOYING the unit 3 code change.
-- Safe to run more than once: existing rows are left alone.
--
-- How to run: Supabase → SQL Editor → paste this whole file → Run.

begin;

insert into public.customers (id, name)
select u.id, nullif(left(trim(u.raw_user_meta_data->>'full_name'), 80), '')
from auth.users u
on conflict (id) do nothing;

commit;

-- Check (optional): should return 0.
-- select count(*) from auth.users u
-- where not exists (select 1 from public.customers c where c.id = u.id);
