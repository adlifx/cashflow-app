-- 0004_hardening.sql
-- Permission hardening + data repair. Safe to re-run.

-- ───────── Every user has a profile ─────────
-- handle_new_user() covers new sign-ups; this repairs accounts created while the
-- trigger was missing (otherwise pages that load profiles.single() get null).
insert into profiles (id)
select u.id from auth.users u
where not exists (select 1 from profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Make the sign-up trigger safe if it ever fires twice.
create or replace function handle_new_user() returns trigger as $$
begin
  insert into profiles(id) values (new.id) on conflict (id) do nothing;
  return new;
end $$ language plpgsql security definer set search_path = public;

-- ───────── Pin search_path on app functions ─────────
alter function set_updated_at() set search_path = public;
alter function record_debt_repayment(uuid, numeric, date, uuid, text, uuid) set search_path = public;
alter function get_cash_balance() set search_path = public;
alter function adjust_debt_balance(uuid, numeric, text) set search_path = public;
alter function pay_commitment(uuid, date, text, uuid) set search_path = public;

-- ───────── Callable only by signed-in users ─────────
-- (Triggers run with table-owner rights and do not need EXECUTE grants.)
revoke execute on function record_debt_repayment(uuid, numeric, date, uuid, text, uuid) from public, anon;
revoke execute on function get_cash_balance() from public, anon;
revoke execute on function adjust_debt_balance(uuid, numeric, text) from public, anon;
revoke execute on function pay_commitment(uuid, date, text, uuid) from public, anon;

grant execute on function record_debt_repayment(uuid, numeric, date, uuid, text, uuid) to authenticated;
grant execute on function get_cash_balance() to authenticated;
grant execute on function adjust_debt_balance(uuid, numeric, text) to authenticated;
grant execute on function pay_commitment(uuid, date, text, uuid) to authenticated;
