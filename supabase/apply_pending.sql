-- apply_pending.sql
-- ONE-SHOT REPAIR / UPGRADE SCRIPT.
-- Use this if your Supabase project already has the tables from 0001_init.sql.
-- Do NOT run 0001_init.sql again on an existing project ("relation ... already exists").
-- This file is idempotent: run it as many times as you like.
--
-- Contains: 0002 income request id + 0003 missing functions + 0004 hardening.
-- Stage 2: stop double-submitted income entries
alter table income add column if not exists client_request_id uuid;
create unique index if not exists income_user_request_uq on income(user_id, client_request_id);


-- 0003_debt_commitment_fns.sql
-- Database functions the app calls but which were missing from the repo.
-- Safe to re-run: every function is CREATE OR REPLACE.
--
--   get_cash_balance()      -> dashboard "cash on hand" / safe-to-spend
--   adjust_debt_balance()   -> Debts page -> Adjust balance
--   pay_commitment()        -> Commitments page -> Mark paid
--
-- Balance rules match lib/finance/balance.ts:
--   cash = opening balances + received income - spending that is not on a credit card

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€ Cash on hand â”€â”€â”€â”€â”€â”€â”€â”€â”€
create or replace function get_cash_balance()
returns numeric
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce((select sum(opening_balance) from accounts where user_id = auth.uid()), 0)
       + coalesce((select sum(amount) from income where user_id = auth.uid() and status = 'received'), 0)
       - coalesce((select sum(amount) from expenses where user_id = auth.uid() and payment_method <> 'credit_card'), 0);
$$;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€ Manual debt balance adjustment â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- Records an audit row (old -> new) and applies the new balance in one transaction.
create or replace function adjust_debt_balance(
  p_debt uuid, p_new numeric, p_reason text
) returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_debt debts%rowtype;
  v_new  numeric(12,2) := round(coalesce(p_new, -1), 2);
begin
  select * into v_debt from debts where id = p_debt and user_id = auth.uid() for update;
  if not found then raise exception 'Debt not found'; end if;
  if v_new < 0 then raise exception 'Balance cannot be negative'; end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'A reason is required'; end if;

  insert into debt_adjustments(user_id, debt_id, old_balance, new_balance, reason)
  values (auth.uid(), p_debt, v_debt.current_balance, v_new, trim(p_reason));

  update debts set current_balance = v_new where id = p_debt;
end $$;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€ Mark a commitment occurrence paid â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- Creates ONE expense, marks the occurrence paid, and (when the commitment is linked
-- to a debt) lowers that debt with a single matching repayment row.
-- Idempotent on p_request_id, so a double submit never records twice.
create or replace function pay_commitment(
  p_occ uuid, p_paid_on date, p_method text, p_request_id uuid
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_occ     commitment_occurrences%rowtype;
  v_cm      commitments%rowtype;
  v_debt    debts%rowtype;
  v_expense uuid;
  v_applied numeric(12,2);
begin
  select * into v_occ from commitment_occurrences
   where id = p_occ and user_id = auth.uid() for update;
  if not found then raise exception 'Commitment occurrence not found'; end if;

  -- A repeated request id returns the expense it already created.
  select id into v_expense from expenses
   where user_id = auth.uid() and client_request_id = p_request_id;
  if found then
    update commitment_occurrences
       set status = 'paid', expense_id = coalesce(expense_id, v_expense)
     where id = v_occ.id;
    return v_expense;
  end if;

  if v_occ.status = 'paid' then return v_occ.expense_id; end if;

  select * into v_cm from commitments where id = v_occ.commitment_id;
  if not found then raise exception 'Commitment not found'; end if;

  insert into expenses(user_id, spent_at, description, category, amount, payment_method,
                       is_essential, debt_id, commitment_occurrence_id, client_request_id)
  values (auth.uid(), (p_paid_on::timestamp at time zone 'Asia/Kuala_Lumpur'),
          'Commitment: ' || v_cm.name, 'bills', v_occ.amount, p_method,
          true, v_cm.debt_id, v_occ.id, p_request_id)
  returning id into v_expense;

  if v_cm.debt_id is not null then
    select * into v_debt from debts
     where id = v_cm.debt_id and user_id = auth.uid() for update;
    if found then
      v_applied := least(v_debt.current_balance, v_occ.amount);
      if v_applied > 0 then
        update debts set current_balance = current_balance - v_applied where id = v_debt.id;
        insert into debt_repayments(user_id, debt_id, expense_id, paid_on, amount, balance_after)
        values (auth.uid(), v_debt.id, v_expense, p_paid_on, v_applied, v_debt.current_balance - v_applied);
      end if;
    end if;
  end if;

  update commitment_occurrences
     set status = 'paid', expense_id = v_expense
   where id = v_occ.id;

  return v_expense;
end $$;


-- 0004_hardening.sql
-- Permission hardening + data repair. Safe to re-run.

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€ Every user has a profile â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€ Pin search_path on app functions â”€â”€â”€â”€â”€â”€â”€â”€â”€
alter function set_updated_at() set search_path = public;
alter function record_debt_repayment(uuid, numeric, date, uuid, text, uuid) set search_path = public;
alter function get_cash_balance() set search_path = public;
alter function adjust_debt_balance(uuid, numeric, text) set search_path = public;
alter function pay_commitment(uuid, date, text, uuid) set search_path = public;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€ Callable only by signed-in users â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- (Triggers run with table-owner rights and do not need EXECUTE grants.)
revoke execute on function record_debt_repayment(uuid, numeric, date, uuid, text, uuid) from public, anon;
revoke execute on function get_cash_balance() from public, anon;
revoke execute on function adjust_debt_balance(uuid, numeric, text) from public, anon;
revoke execute on function pay_commitment(uuid, date, text, uuid) from public, anon;

grant execute on function record_debt_repayment(uuid, numeric, date, uuid, text, uuid) to authenticated;
grant execute on function get_cash_balance() to authenticated;
grant execute on function adjust_debt_balance(uuid, numeric, text) to authenticated;
grant execute on function pay_commitment(uuid, date, text, uuid) to authenticated;
