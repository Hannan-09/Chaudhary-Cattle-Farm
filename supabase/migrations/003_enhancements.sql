-- Chaudhary Cattle Farm - Migration 003: Enhancements
-- 1. milk.animal_type ('BUFFALO' | 'COW')
-- 2. foods.is_active & suppliers.is_active (soft-delete preserves existing history)
-- 3. supplier_repayments.payment_mode ('CASH' | 'ONLINE' | 'CHEQUE' | 'BANK_TRANSFER')
-- 4. Updated RPC functions for supplier repayments

-- ============================================================================
-- 1. MILK: Add animal_type
-- ============================================================================
alter table public.milk
  add column if not exists animal_type text not null default 'BUFFALO'
  check (animal_type in ('BUFFALO', 'COW'));

-- ============================================================================
-- 2. FOODS & SUPPLIERS: Soft-delete via is_active
-- ============================================================================
alter table public.foods
  add column if not exists is_active boolean not null default true;

alter table public.suppliers
  add column if not exists is_active boolean not null default true;

-- Helpful partial indexes for active dropdown queries
create index if not exists foods_active_name_idx
  on public.foods (name asc)
  where is_active = true;

create index if not exists suppliers_active_name_idx
  on public.suppliers (name asc)
  where is_active = true;

-- ============================================================================
-- 3. SUPPLIER REPAYMENTS: Add payment_mode
-- ============================================================================
alter table public.supplier_repayments
  add column if not exists payment_mode text not null default 'CASH'
  check (payment_mode in ('CASH', 'ONLINE', 'CHEQUE', 'BANK_TRANSFER'));

-- Drop old function signatures before recreating with p_payment_mode
drop function if exists public.record_supplier_repayment(bigint, numeric, date);
drop function if exists public.update_supplier_repayment(bigint, bigint, numeric, date);

create or replace function public.record_supplier_repayment(
  p_supplier_id bigint,
  p_amount numeric,
  p_created_date date default current_date,
  p_payment_mode text default 'CASH'
)
returns public.supplier_repayments
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_repayment public.supplier_repayments;
begin
  if p_amount <= 0 then
    raise exception 'Repayment amount must be greater than zero.';
  end if;

  if p_payment_mode not in ('CASH', 'ONLINE', 'CHEQUE', 'BANK_TRANSFER') then
    raise exception 'Invalid payment mode: %.', p_payment_mode;
  end if;

  update public.suppliers
  set balance = balance - round(p_amount, 2)
  where id = p_supplier_id;
  if not found then
    raise exception 'Selected supplier not found.';
  end if;

  insert into public.supplier_repayments (
    supplier_id, amount, created_date, payment_mode
  )
  values (
    p_supplier_id, round(p_amount, 2), coalesce(p_created_date, current_date), p_payment_mode
  )
  returning * into v_repayment;

  return v_repayment;
end;
$$;

create or replace function public.update_supplier_repayment(
  p_repayment_id bigint,
  p_supplier_id bigint,
  p_amount numeric,
  p_created_date date,
  p_payment_mode text default 'CASH'
)
returns public.supplier_repayments
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.supplier_repayments;
  v_updated public.supplier_repayments;
begin
  if p_amount <= 0 then
    raise exception 'Repayment amount must be greater than zero.';
  end if;

  if p_payment_mode not in ('CASH', 'ONLINE', 'CHEQUE', 'BANK_TRANSFER') then
    raise exception 'Invalid payment mode: %.', p_payment_mode;
  end if;

  select * into v_old
  from public.supplier_repayments
  where id = p_repayment_id
  for update;

  if not found then
    raise exception 'Repayment record not found.';
  end if;

  -- Restore old supplier balance
  update public.suppliers
  set balance = balance + v_old.amount
  where id = v_old.supplier_id;

  -- Deduct new repayment from selected supplier
  update public.suppliers
  set balance = balance - round(p_amount, 2)
  where id = p_supplier_id;
  if not found then
    raise exception 'Selected supplier not found.';
  end if;

  update public.supplier_repayments
  set
    supplier_id = p_supplier_id,
    amount = round(p_amount, 2),
    created_date = coalesce(p_created_date, created_date),
    payment_mode = p_payment_mode
  where id = p_repayment_id
  returning * into v_updated;

  return v_updated;
end;
$$;

revoke execute on function public.record_supplier_repayment(bigint, numeric, date, text) from public, anon;
grant execute on function public.record_supplier_repayment(bigint, numeric, date, text) to authenticated;

revoke execute on function public.update_supplier_repayment(bigint, bigint, numeric, date, text) from public, anon;
grant execute on function public.update_supplier_repayment(bigint, bigint, numeric, date, text) to authenticated;
