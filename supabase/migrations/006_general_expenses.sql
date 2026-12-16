-- Chaudhary Cattle Farm - Migration 006: General Farm Expenses & Staff Khata
-- Creates:
--   1. public.expense_categories (seeded + extensible)
--   2. public.general_expenses (Staff Salary, Electricity, Diesel, Maintenance, etc.)
--   3. Updates public.get_dashboard_summary to include monthly_other_expense & all_time_other_expense

-- ============================================================================
-- 1. EXPENSE CATEGORIES
-- ============================================================================
create table if not exists public.expense_categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.expense_categories (name)
values
  ('Staff Salary'),
  ('Electricity'),
  ('Diesel / Fuel'),
  ('Green Fodder'),
  ('Shed Maintenance'),
  ('Transport'),
  ('Other')
on conflict (name) do nothing;

-- ============================================================================
-- 2. GENERAL EXPENSES
-- ============================================================================
create table if not exists public.general_expenses (
  id bigint generated always as identity primary key,
  category_id bigint not null references public.expense_categories(id) on delete restrict,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_mode text not null default 'CASH' check (payment_mode in ('CASH', 'ONLINE', 'BANK_TRANSFER')),
  expense_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists general_expenses_category_idx on public.general_expenses (category_id);
create index if not exists general_expenses_date_idx on public.general_expenses (expense_date desc, id desc);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.expense_categories enable row level security;
alter table public.general_expenses enable row level security;

drop policy if exists "authenticated_all_expense_categories" on public.expense_categories;
create policy "authenticated_all_expense_categories" on public.expense_categories
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_general_expenses" on public.general_expenses;
create policy "authenticated_all_general_expenses" on public.general_expenses
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

-- ============================================================================
-- 4. UPDATE DASHBOARD SUMMARY RPC TO INCLUDE GENERAL EXPENSES
-- ============================================================================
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
    'monthly_other_expense', coalesce((
      select round(sum(amount), 2) from public.general_expenses
      where expense_date between p_month_start and p_month_end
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
    'all_time_other_expense', coalesce((
      select round(sum(amount), 2) from public.general_expenses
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

revoke execute on function public.get_dashboard_summary(date, date) from public, anon;
grant execute on function public.get_dashboard_summary(date, date) to authenticated;
