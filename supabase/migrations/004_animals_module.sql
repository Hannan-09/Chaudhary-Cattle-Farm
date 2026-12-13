-- Chaudhary Cattle Farm - Migration 004: Animals Module
-- Creates:
--   1. public.animal_breeds (seeded + user can add custom "Other" breeds)
--   2. public.lactation_states (seeded with English + Gujarati meaning + custom "Other")
--   3. public.animals (full CRUD with soft-delete is_active)

-- ============================================================================
-- 1. ANIMAL BREEDS (Dynamic lookup for dropdown + "Add Other")
-- ============================================================================
create table if not exists public.animal_breeds (
  id bigint generated always as identity primary key,
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.animal_breeds (name)
values
  ('Murrah'),
  ('Mehsana'),
  ('Surti'),
  ('Jaffarbadi'),
  ('Nili-Ravi'),
  ('Bhadawari'),
  ('Nagpuri'),
  ('Pandharpuri'),
  ('Toda'),
  ('Cross Breed')
on conflict (name) do nothing;

-- ============================================================================
-- 2. LACTATION STATES (Dynamic lookup with English + Gujarati meaning)
-- ============================================================================
create table if not exists public.lactation_states (
  id bigint generated always as identity primary key,
  name text not null unique,
  gujarati_label text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.lactation_states (name, gujarati_label)
values
  ('Fresh Lactation', 'તાજું વિયાણ (નવું દૂધ શરૂ)'),
  ('Early Lactation', 'શરૂઆતનું દૂધ (વધતું દૂધ)'),
  ('Mid Lactation', 'મધ્યમ દૂધ (સ્થિર દૂધ)'),
  ('Late Lactation', 'છેલ્લું દૂધ (ઘટતું દૂધ)'),
  ('Dry', 'વસૂકેલ (દૂધ બંધ)'),
  ('Dry - Close Up', 'વિયાણ નજીક (તૈયારી)'),
  ('Calf', 'નાનું બચ્ચું (વાછરડું / પાડિયું)'),
  ('Heifer', 'જુવાન વોડકી / પાડી (પહેલા વિયાણ પહેલાં)')
on conflict (name) do nothing;

-- ============================================================================
-- 3. ANIMALS MASTER TABLE
-- ============================================================================
create table if not exists public.animals (
  id bigint generated always as identity primary key,
  name text not null,
  tag_number text not null unique,
  animal_type text not null check (animal_type in ('BUFFALO', 'COW')),
  breed_id bigint not null references public.animal_breeds(id) on delete restrict,
  entry_date date not null default current_date,
  lactation_number integer not null default 0 check (lactation_number >= 0),
  lactation_state_id bigint not null references public.lactation_states(id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists animals_active_idx on public.animals (is_active, created_at desc);
create index if not exists animals_breed_id_idx on public.animals (breed_id);
create index if not exists animals_lactation_state_id_idx on public.animals (lactation_state_id);
create index if not exists animals_type_idx on public.animals (animal_type) where is_active = true;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) - Authenticated Users Only
-- ============================================================================
alter table public.animal_breeds enable row level security;
alter table public.lactation_states enable row level security;
alter table public.animals enable row level security;

drop policy if exists "authenticated_all_animal_breeds" on public.animal_breeds;
create policy "authenticated_all_animal_breeds" on public.animal_breeds
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_lactation_states" on public.lactation_states;
create policy "authenticated_all_lactation_states" on public.lactation_states
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);

drop policy if exists "authenticated_all_animals" on public.animals;
create policy "authenticated_all_animals" on public.animals
  for all to authenticated using ((select auth.uid()) is not null) with check ((select auth.uid()) is not null);
