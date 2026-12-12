-- Chaudhary Cattle Farm - Initial Supabase Schema, RLS, Indexes & Atomic RPC Functions
-- Run this in Supabase Dashboard -> SQL Editor (or via supabase db push).

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Dynamic Dairy Codes (replaces hardcoded '0599' and '0868')
create table if not exists public.dairy_codes (
  code text primary key,
  label text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.dairy_codes (code, label)
values
  ('0599', 'Dairy 0599'),
  ('0868', 'Dairy 0868')
on conflict (code) do nothing;

-- Milk Records
create table if not exists public.milk (
  id bigint generated always as identity primary key,
  shift text not null check (shift in ('MORNING', 'EVENING')),
  code text not null references public.dairy_codes(code) on update cascade,
  created_date date not null default current_date,
  liters numeric(10,2) not null check (liters > 0),
  fat numeric(5,2) not null check (fat > 0),
  rate numeric(10,2) not null check (rate > 0),
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

-- Food Master Catalog
create table if not exists public.foods (
  id bigint generated always as identity primary key,
  name text not null unique,
  unit text not null,
  stock numeric(12,2) not null default 0 check (stock >= 0),
  created_at timestamptz not null default now()
);

-- Suppliers
create table if not exists public.suppliers (
  id bigint generated always as identity primary key,
  name text not null unique,
  contact text not null,
  balance numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

-- Food Purchases (FIFO batches; includes supplier_id, replacing legacy SupplierLedger)
create table if not exists public.food_purchases (
  id bigint generated always as identity primary key,
  food_id bigint not null references public.foods(id) on delete restrict,
  supplier_id bigint not null references public.suppliers(id) on delete restrict,
  rate numeric(10,2) not null check (rate > 0),
  qty numeric(12,2) not null check (qty > 0),
  remaining_qty numeric(12,2) not null check (remaining_qty >= 0 and remaining_qty <= qty),
  amount numeric(12,2) not null check (amount > 0),
  created_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- Food Usage (linked to exact FIFO purchase batch consumed)
create table if not exists public.food_usages (
  id bigint generated always as identity primary key,
  food_id bigint not null references public.foods(id) on delete restrict,
  purchase_id bigint not null references public.food_purchases(id) on delete restrict,
  shift text not null check (shift in ('MORNING', 'EVENING')),
  created_date date not null default current_date,
  qty numeric(12,2) not null check (qty > 0),
  rate numeric(10,2) not null,
  amount numeric(12,2) not null,
  created_at timestamptz not null default now()
);

-- Supplier Repayments
create table if not exists public.supplier_repayments (
  id bigint generated always as identity primary key,
  supplier_id bigint not null references public.suppliers(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  created_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- Medical / Veterinary Expenses
create table if not exists public.medical_records (
  id bigint generated always as identity primary key,
  supplier_id bigint not null references public.suppliers(id) on delete restrict,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_mode text not null check (payment_mode in ('CASH', 'PAYLATER')),
  created_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES (Foreign keys, FIFO partial index, date range queries)
-- ============================================================================

create index if not exists milk_created_date_idx on public.milk (created_date desc, id desc);
create index if not exists milk_code_shift_date_idx on public.milk (code, shift, created_date desc);

create index if not exists food_purchases_food_id_idx on public.food_purchases (food_id);
create index if not exists food_purchases_supplier_id_idx on public.food_purchases (supplier_id);
create index if not exists food_purchases_created_date_idx on public.food_purchases (created_date desc, id desc);
-- Optimized partial index for FIFO consumption
create index if not exists food_purchases_fifo_idx
  on public.food_purchases (food_id, created_date asc, id asc)
  where remaining_qty > 0;

create index if not exists food_usages_food_id_idx on public.food_usages (food_id);
create index if not exists food_usages_purchase_id_idx on public.food_usages (purchase_id);
create index if not exists food_usages_created_date_idx on public.food_usages (created_date desc, id desc);

create index if not exists supplier_repayments_supplier_id_idx on public.supplier_repayments (supplier_id);
create index if not exists supplier_repayments_created_date_idx on public.supplier_repayments (created_date desc, id desc);

create index if not exists medical_records_supplier_id_idx on public.medical_records (supplier_id);
create index if not exists medical_records_created_date_idx on public.medical_records (created_date desc, id desc);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) - Authenticated Users Only
-- ============================================================================

alter table public.dairy_codes enable row level security;
alter table public.milk enable row level security;
alter table public.foods enable row level security;
alter table public.suppliers enable row level security;
alter table public.food_purchases enable row level security;
alter table public.food_usages enable row level security;
alter table public.supplier_repayments enable row level security;
alter table public.medical_records enable row level security;

-- Helper policies: only signed-in users can access farm data
drop policy if exists "authenticated_all_dairy_codes" on public.dairy_codes;
create policy "authenticated_all_dairy_codes" on public.dairy_codes
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_milk" on public.milk;
create policy "authenticated_all_milk" on public.milk
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_foods" on public.foods;
create policy "authenticated_all_foods" on public.foods
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_suppliers" on public.suppliers;
create policy "authenticated_all_suppliers" on public.suppliers
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_food_purchases" on public.food_purchases;
create policy "authenticated_all_food_purchases" on public.food_purchases
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_food_usages" on public.food_usages;
create policy "authenticated_all_food_usages" on public.food_usages
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_supplier_repayments" on public.supplier_repayments;
create policy "authenticated_all_supplier_repayments" on public.supplier_repayments
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_medical_records" on public.medical_records;
create policy "authenticated_all_medical_records" on public.medical_records
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

-- ============================================================================
-- 4. ATOMIC RPC FUNCTIONS (Replace Spring Boot @Transactional)
-- ============================================================================

-- 4.1 Record Food Purchase (creates FIFO batch + updates stock & supplier balance)
create or replace function public.record_food_purchase(
  p_food_id bigint,
  p_supplier_id bigint,
  p_rate numeric,
  p_qty numeric,
  p_amount numeric,
  p_created_date date default current_date
)
returns public.food_purchases
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_purchase public.food_purchases;
begin
  if p_rate <= 0 or p_qty <= 0 or p_amount <= 0 then
    raise exception 'Rate, quantity, and amount must be greater than zero.';
  end if;

  update public.foods
  set stock = stock + p_qty
  where id = p_food_id;
  if not found then
    raise exception 'Selected food item not found.';
  end if;

  update public.suppliers
  set balance = balance + p_amount
  where id = p_supplier_id;
  if not found then
    raise exception 'Selected supplier not found.';
  end if;

  insert into public.food_purchases (
    food_id, supplier_id, rate, qty, remaining_qty, amount, created_date
  )
  values (
    p_food_id, p_supplier_id, round(p_rate, 2), round(p_qty, 2), round(p_qty, 2), round(p_amount, 2), coalesce(p_created_date, current_date)
  )
  returning * into v_purchase;

  return v_purchase;
end;
$$;

-- 4.2 Record Food Usage using FIFO batches
create or replace function public.record_food_usage_fifo(
  p_food_id bigint,
  p_qty numeric,
  p_shift text,
  p_created_date date default current_date
)
returns setof public.food_usages
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_current_stock numeric;
  v_remaining numeric := round(p_qty, 2);
  v_take numeric;
  v_batch record;
  v_usage public.food_usages;
begin
  if p_qty <= 0 then
    raise exception 'Quantity must be greater than zero.';
  end if;

  if p_shift not in ('MORNING', 'EVENING') then
    raise exception 'Shift must be MORNING or EVENING.';
  end if;

  -- Lock food row to prevent concurrent stock races
  select stock into v_current_stock
  from public.foods
  where id = p_food_id
  for update;

  if not found then
    raise exception 'Selected food item not found.';
  end if;

  if v_current_stock < v_remaining then
    raise exception 'Insufficient Stock: available %, requested %.', v_current_stock, v_remaining;
  end if;

  update public.foods
  set stock = stock - v_remaining
  where id = p_food_id;

  for v_batch in
    select id, rate, remaining_qty
    from public.food_purchases
    where food_id = p_food_id and remaining_qty > 0
    order by created_date asc, id asc
    for update
  loop
    exit when v_remaining <= 0;

    if v_batch.remaining_qty >= v_remaining then
      v_take := v_remaining;
    else
      v_take := v_batch.remaining_qty;
    end if;

    update public.food_purchases
    set remaining_qty = remaining_qty - v_take
    where id = v_batch.id;

    insert into public.food_usages (
      food_id, purchase_id, shift, created_date, qty, rate, amount
    )
    values (
      p_food_id,
      v_batch.id,
      p_shift,
      coalesce(p_created_date, current_date),
      round(v_take, 2),
      v_batch.rate,
      round(v_take * v_batch.rate, 2)
    )
    returning * into v_usage;

    return next v_usage;
    v_remaining := v_remaining - v_take;
  end loop;

  if v_remaining > 0 then
    raise exception 'Insufficient FIFO batch stock remaining: % short.', v_remaining;
  end if;

  return;
end;
$$;

-- 4.3 Delete Food Usage (restores food stock & FIFO batch remaining_qty)
create or replace function public.delete_food_usage(
  p_usage_id bigint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_usage public.food_usages;
begin
  select * into v_usage
  from public.food_usages
  where id = p_usage_id
  for update;

  if not found then
    raise exception 'Food usage record not found.';
  end if;

  update public.foods
  set stock = stock + v_usage.qty
  where id = v_usage.food_id;

  update public.food_purchases
  set remaining_qty = remaining_qty + v_usage.qty
  where id = v_usage.purchase_id;

  delete from public.food_usages
  where id = p_usage_id;
end;
$$;

-- 4.4 Record Medical Expense (updates supplier balance only if PAYLATER)
create or replace function public.record_medical_expense(
  p_supplier_id bigint,
  p_description text,
  p_amount numeric,
  p_payment_mode text,
  p_created_date date default current_date
)
returns public.medical_records
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_record public.medical_records;
begin
  if p_amount <= 0 then
    raise exception 'Amount must be greater than zero.';
  end if;

  if p_payment_mode not in ('CASH', 'PAYLATER') then
    raise exception 'Payment mode must be CASH or PAYLATER.';
  end if;

  if p_payment_mode = 'PAYLATER' then
    update public.suppliers
    set balance = balance + round(p_amount, 2)
    where id = p_supplier_id;
    if not found then
      raise exception 'Selected supplier not found.';
    end if;
  else
    perform 1 from public.suppliers where id = p_supplier_id;
    if not found then
      raise exception 'Selected supplier not found.';
    end if;
  end if;

  insert into public.medical_records (
    supplier_id, description, amount, payment_mode, created_date
  )
  values (
    p_supplier_id, trim(p_description), round(p_amount, 2), p_payment_mode, coalesce(p_created_date, current_date)
  )
  returning * into v_record;

  return v_record;
end;
$$;

-- 4.5 Record Supplier Repayment
create or replace function public.record_supplier_repayment(
  p_supplier_id bigint,
  p_amount numeric,
  p_created_date date default current_date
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

  update public.suppliers
  set balance = balance - round(p_amount, 2)
  where id = p_supplier_id;
  if not found then
    raise exception 'Selected supplier not found.';
  end if;

  insert into public.supplier_repayments (
    supplier_id, amount, created_date
  )
  values (
    p_supplier_id, round(p_amount, 2), coalesce(p_created_date, current_date)
  )
  returning * into v_repayment;

  return v_repayment;
end;
$$;

-- 4.6 Dashboard Summary RPC (single round-trip for KPIs)
create or replace function public.get_dashboard_summary(
  p_month_start date,
  p_month_end date
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'monthly_income', coalesce((
      select round(sum(amount), 2) from public.milk
      where created_date between p_month_start and p_month_end
    ), 0),
    'monthly_food_expense', coalesce((
      select round(sum(amount), 2) from public.food_usages
      where created_date between p_month_start and p_month_end
    ), 0),
    'monthly_medical_expense', coalesce((
      select round(sum(amount), 2) from public.medical_records
      where created_date between p_month_start and p_month_end
    ), 0),
    'total_payable', coalesce((
      select round(sum(balance), 2) from public.suppliers
    ), 0),
    'all_time_milk_income', coalesce((
      select round(sum(amount), 2) from public.milk
    ), 0),
    'all_time_cash_medical', coalesce((
      select round(sum(amount), 2) from public.medical_records
      where payment_mode = 'CASH'
    ), 0),
    'all_time_repayments', coalesce((
      select round(sum(amount), 2) from public.supplier_repayments
    ), 0),
    'milk_by_code', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select
          dc.code,
          dc.label,
          coalesce(sum(m.liters) filter (where m.shift = 'MORNING'), 0) as morning_liters,
          coalesce(sum(m.liters) filter (where m.shift = 'EVENING'), 0) as evening_liters,
          coalesce(sum(m.amount), 0) as total_amount
        from public.dairy_codes dc
        left join public.milk m
          on m.code = dc.code
          and m.created_date between p_month_start and p_month_end
        where dc.is_active = true
        group by dc.code, dc.label
        order by dc.code asc
      ) t
    ), '[]'::jsonb)
  );
$$;

-- Restrict RPC execute permission to authenticated users
revoke execute on function public.record_food_purchase(bigint, bigint, numeric, numeric, numeric, date) from public, anon;
grant execute on function public.record_food_purchase(bigint, bigint, numeric, numeric, numeric, date) to authenticated;

revoke execute on function public.record_food_usage_fifo(bigint, numeric, text, date) from public, anon;
grant execute on function public.record_food_usage_fifo(bigint, numeric, text, date) to authenticated;

revoke execute on function public.delete_food_usage(bigint) from public, anon;
grant execute on function public.delete_food_usage(bigint) to authenticated;

revoke execute on function public.record_medical_expense(bigint, text, numeric, text, date) from public, anon;
grant execute on function public.record_medical_expense(bigint, text, numeric, text, date) to authenticated;

revoke execute on function public.record_supplier_repayment(bigint, numeric, date) from public, anon;
grant execute on function public.record_supplier_repayment(bigint, numeric, date) to authenticated;

revoke execute on function public.get_dashboard_summary(date, date) from public, anon;
grant execute on function public.get_dashboard_summary(date, date) to authenticated;
