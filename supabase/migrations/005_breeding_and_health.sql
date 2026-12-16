-- Chaudhary Cattle Farm - Migration 005: Animal Breeding, Calving & Health Tracker
-- Creates:
--   1. public.animal_health_events (Vaccinations, Treatments, Deworming)
--   2. public.animal_breeding_events (AI/Mating, PD Checks, Expected & Actual Calving)

-- ============================================================================
-- 1. ANIMAL HEALTH & VACCINATION EVENTS
-- ============================================================================
create table if not exists public.animal_health_events (
  id bigint generated always as identity primary key,
  animal_id bigint not null references public.animals(id) on delete cascade,
  event_type text not null check (event_type in ('VACCINATION', 'TREATMENT', 'DEWORMING')),
  title text not null,
  event_date date not null default current_date,
  next_due_date date,
  cost numeric(12,2) not null default 0 check (cost >= 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists animal_health_animal_idx on public.animal_health_events (animal_id);
create index if not exists animal_health_due_idx on public.animal_health_events (next_due_date asc) where next_due_date is not null;
create index if not exists animal_health_date_idx on public.animal_health_events (event_date desc, id desc);

-- ============================================================================
-- 2. ANIMAL BREEDING / AI & CALVING EVENTS
-- ============================================================================
create table if not exists public.animal_breeding_events (
  id bigint generated always as identity primary key,
  animal_id bigint not null references public.animals(id) on delete cascade,
  ai_date date not null default current_date,
  bull_or_semen text not null default '',
  pd_check_date date,
  pd_result text not null default 'PENDING' check (pd_result in ('PENDING', 'PREGNANT', 'NOT_PREGNANT')),
  expected_calving_date date,
  actual_calving_date date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists animal_breeding_animal_idx on public.animal_breeding_events (animal_id);
create index if not exists animal_breeding_calving_idx on public.animal_breeding_events (expected_calving_date asc) where actual_calving_date is null;
create index if not exists animal_breeding_ai_date_idx on public.animal_breeding_events (ai_date desc, id desc);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) - Authenticated Users Only
-- ============================================================================
alter table public.animal_health_events enable row level security;
alter table public.animal_breeding_events enable row level security;

drop policy if exists "authenticated_all_animal_health" on public.animal_health_events;
create policy "authenticated_all_animal_health" on public.animal_health_events
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_animal_breeding" on public.animal_breeding_events;
create policy "authenticated_all_animal_breeding" on public.animal_breeding_events
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);
