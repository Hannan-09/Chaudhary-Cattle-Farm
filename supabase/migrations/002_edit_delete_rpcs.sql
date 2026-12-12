-- Chaudhary Cattle Farm - Atomic Edit & Delete RPC Functions
-- Run this in Supabase Dashboard -> SQL Editor (after 001_initial_schema.sql).

-- ============================================================================
-- 1. FOOD PURCHASE: UPDATE & DELETE (FIFO batch safe)
-- ============================================================================

create or replace function public.update_food_purchase(
  p_purchase_id bigint,
  p_food_id bigint,
  p_supplier_id bigint,
  p_rate numeric,
  p_qty numeric,
  p_amount numeric,
  p_created_date date
)
returns public.food_purchases
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.food_purchases;
  v_used numeric;
  v_new_remaining numeric;
  v_updated public.food_purchases;
begin
  if p_rate <= 0 or p_qty <= 0 or p_amount <= 0 then
    raise exception 'Rate, quantity, and amount must be greater than zero.';
  end if;

  select * into v_old
  from public.food_purchases
  where id = p_purchase_id
  for update;

  if not found then
    raise exception 'Food purchase record not found.';
  end if;

  v_used := v_old.qty - v_old.remaining_qty;

  if p_food_id <> v_old.food_id and v_used > 0 then
    raise exception 'Cannot change food item because % units from this batch are already used.', v_used;
  end if;

  if round(p_qty, 2) < v_used then
    raise exception 'Quantity cannot be less than already consumed amount (%).', v_used;
  end if;

  v_new_remaining := round(p_qty, 2) - v_used;

  -- Adjust food stock
  if p_food_id = v_old.food_id then
    update public.foods
    set stock = stock + (round(p_qty, 2) - v_old.qty)
    where id = p_food_id;
  else
    update public.foods set stock = stock - v_old.qty where id = v_old.food_id;
    update public.foods set stock = stock + round(p_qty, 2) where id = p_food_id;
  end if;

  -- Adjust supplier balance
  if p_supplier_id = v_old.supplier_id then
    update public.suppliers
    set balance = balance + (round(p_amount, 2) - v_old.amount)
    where id = p_supplier_id;
  else
    update public.suppliers set balance = balance - v_old.amount where id = v_old.supplier_id;
    update public.suppliers set balance = balance + round(p_amount, 2) where id = p_supplier_id;
  end if;

  update public.food_purchases
  set
    food_id = p_food_id,
    supplier_id = p_supplier_id,
    rate = round(p_rate, 2),
    qty = round(p_qty, 2),
    remaining_qty = v_new_remaining,
    amount = round(p_amount, 2),
    created_date = coalesce(p_created_date, created_date)
  where id = p_purchase_id
  returning * into v_updated;

  return v_updated;
end;
$$;

create or replace function public.delete_food_purchase(
  p_purchase_id bigint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.food_purchases;
begin
  select * into v_old
  from public.food_purchases
  where id = p_purchase_id
  for update;

  if not found then
    raise exception 'Food purchase record not found.';
  end if;

  if v_old.remaining_qty < v_old.qty then
    raise exception 'Cannot delete: % units from this batch are already used. Delete the related food usage entries first.', (v_old.qty - v_old.remaining_qty);
  end if;

  update public.foods
  set stock = stock - v_old.qty
  where id = v_old.food_id;

  update public.suppliers
  set balance = balance - v_old.amount
  where id = v_old.supplier_id;

  delete from public.food_purchases
  where id = p_purchase_id;
end;
$$;

-- ============================================================================
-- 2. FOOD USAGE: UPDATE (Restore old batch + re-apply FIFO atomically)
-- ============================================================================

create or replace function public.update_food_usage(
  p_usage_id bigint,
  p_food_id bigint,
  p_qty numeric,
  p_shift text,
  p_created_date date
)
returns setof public.food_usages
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Restore old stock & FIFO batch, then delete old record
  perform public.delete_food_usage(p_usage_id);

  -- Re-consume using FIFO atomically (rolls back everything if insufficient stock)
  return query
    select * from public.record_food_usage_fifo(
      p_food_id,
      p_qty,
      p_shift,
      p_created_date
    );
end;
$$;

-- ============================================================================
-- 3. MEDICAL EXPENSE: UPDATE & DELETE (Supplier PAYLATER balance safe)
-- ============================================================================

create or replace function public.update_medical_expense(
  p_medical_id bigint,
  p_supplier_id bigint,
  p_description text,
  p_amount numeric,
  p_payment_mode text,
  p_created_date date
)
returns public.medical_records
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.medical_records;
  v_updated public.medical_records;
begin
  if p_amount <= 0 then
    raise exception 'Amount must be greater than zero.';
  end if;

  if p_payment_mode not in ('CASH', 'PAYLATER') then
    raise exception 'Payment mode must be CASH or PAYLATER.';
  end if;

  select * into v_old
  from public.medical_records
  where id = p_medical_id
  for update;

  if not found then
    raise exception 'Medical record not found.';
  end if;

  -- Reverse old PAYLATER balance impact
  if v_old.payment_mode = 'PAYLATER' then
    update public.suppliers
    set balance = balance - v_old.amount
    where id = v_old.supplier_id;
  end if;

  -- Apply new PAYLATER balance impact
  if p_payment_mode = 'PAYLATER' then
    update public.suppliers
    set balance = balance + round(p_amount, 2)
    where id = p_supplier_id;
    if not found then
      raise exception 'Selected supplier not found.';
    end if;
  end if;

  update public.medical_records
  set
    supplier_id = p_supplier_id,
    description = trim(p_description),
    amount = round(p_amount, 2),
    payment_mode = p_payment_mode,
    created_date = coalesce(p_created_date, created_date)
  where id = p_medical_id
  returning * into v_updated;

  return v_updated;
end;
$$;

create or replace function public.delete_medical_expense(
  p_medical_id bigint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.medical_records;
begin
  select * into v_old
  from public.medical_records
  where id = p_medical_id
  for update;

  if not found then
    raise exception 'Medical record not found.';
  end if;

  if v_old.payment_mode = 'PAYLATER' then
    update public.suppliers
    set balance = balance - v_old.amount
    where id = v_old.supplier_id;
  end if;

  delete from public.medical_records
  where id = p_medical_id;
end;
$$;

-- ============================================================================
-- 4. SUPPLIER REPAYMENT: UPDATE & DELETE (Supplier balance safe)
-- ============================================================================

create or replace function public.update_supplier_repayment(
  p_repayment_id bigint,
  p_supplier_id bigint,
  p_amount numeric,
  p_created_date date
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
    created_date = coalesce(p_created_date, created_date)
  where id = p_repayment_id
  returning * into v_updated;

  return v_updated;
end;
$$;

create or replace function public.delete_supplier_repayment(
  p_repayment_id bigint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.supplier_repayments;
begin
  select * into v_old
  from public.supplier_repayments
  where id = p_repayment_id
  for update;

  if not found then
    raise exception 'Repayment record not found.';
  end if;

  update public.suppliers
  set balance = balance + v_old.amount
  where id = v_old.supplier_id;

  delete from public.supplier_repayments
  where id = p_repayment_id;
end;
$$;

-- Restrict RPC execute permission to authenticated users
revoke execute on function public.update_food_purchase(bigint, bigint, bigint, numeric, numeric, numeric, date) from public, anon;
grant execute on function public.update_food_purchase(bigint, bigint, bigint, numeric, numeric, numeric, date) to authenticated;

revoke execute on function public.delete_food_purchase(bigint) from public, anon;
grant execute on function public.delete_food_purchase(bigint) to authenticated;

revoke execute on function public.update_food_usage(bigint, bigint, numeric, text, date) from public, anon;
grant execute on function public.update_food_usage(bigint, bigint, numeric, text, date) to authenticated;

revoke execute on function public.update_medical_expense(bigint, bigint, text, numeric, text, date) from public, anon;
grant execute on function public.update_medical_expense(bigint, bigint, text, numeric, text, date) to authenticated;

revoke execute on function public.delete_medical_expense(bigint) from public, anon;
grant execute on function public.delete_medical_expense(bigint) to authenticated;

revoke execute on function public.update_supplier_repayment(bigint, bigint, numeric, date) from public, anon;
grant execute on function public.update_supplier_repayment(bigint, bigint, numeric, date) to authenticated;

revoke execute on function public.delete_supplier_repayment(bigint) from public, anon;
grant execute on function public.delete_supplier_repayment(bigint) to authenticated;
