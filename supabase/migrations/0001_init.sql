-- CarScore AI — initial schema (PostgreSQL / Supabase compatible)
--
-- Apply with the Supabase CLI (`supabase db push`) or psql against any Postgres
-- 13+ instance. Uses gen_random_uuid() (built into Postgres 13+).
--
-- Design notes:
--   * car_analyses stores a denormalized SNAPSHOT of the vehicle + the computed
--     result, so historical analyses stay reproducible even if catalog/market
--     data changes later.
--   * price_adjustments holds the per-analysis breakdown line items (one row per
--     adjustment), mirroring the deterministic pricing engine output.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type title_status as enum ('clean', 'rebuilt', 'salvage', 'flood', 'lemon');
exception when duplicate_object then null; end $$;

do $$ begin
  create type damage_history as enum ('none', 'minor', 'major', 'frame');
exception when duplicate_object then null; end $$;

do $$ begin
  create type seller_type as enum ('private', 'dealer', 'certified');
exception when duplicate_object then null; end $$;

do $$ begin
  create type service_history as enum ('full', 'partial', 'none');
exception when duplicate_object then null; end $$;

do $$ begin
  create type risk_level as enum ('low', 'medium', 'elevated', 'high');
exception when duplicate_object then null; end $$;

do $$ begin
  create type buy_decision as enum ('Buy', 'Fair Deal / Consider', 'Overpriced', 'Avoid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type adjustment_severity as enum ('positive', 'neutral', 'warning', 'danger');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- users
-- App-level profile. On Supabase, link id to auth.users(id); on plain Postgres
-- this stands alone.
-- ---------------------------------------------------------------------------
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text unique,
  display_name  text,
  is_beginner   boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- vehicles
-- Canonical vehicle catalog / decoded VIN cache. Optional reference target for
-- analyses; analyses also snapshot these fields directly.
-- ---------------------------------------------------------------------------
create table if not exists vehicles (
  id              uuid primary key default gen_random_uuid(),
  vin             text unique,
  year            int  not null,
  make            text not null,
  model           text not null,
  trim            text,
  body_type       text,
  created_at      timestamptz not null default now()
);

create index if not exists vehicles_make_model_year_idx
  on vehicles (make, model, year);

-- ---------------------------------------------------------------------------
-- car_analyses
-- One row per analysis run. Snapshots vehicle + inputs + deterministic result.
-- ---------------------------------------------------------------------------
create table if not exists car_analyses (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid references users(id) on delete set null,
  vehicle_id          uuid references vehicles(id) on delete set null,

  -- Vehicle detail snapshot
  vin                 text,
  year                int  not null,
  make                text not null,
  model               text not null,
  trim                text,
  mileage             int  not null,
  zip                 text,

  -- Condition / history inputs
  title_status        title_status     not null,
  damage_history      damage_history   not null,
  owners              int              not null default 1,
  service_history     service_history  not null default 'partial',
  accidents           int              not null default 0,
  seller_type         seller_type      not null default 'dealer',
  odometer_issue      boolean          not null default false,
  buyer_is_beginner   boolean          not null default true,

  -- Deterministic result
  listing_price       numeric(10,2) not null,
  base_market_price   numeric(10,2) not null,
  estimated_fair_price numeric(10,2) not null,
  suggested_range_low  numeric(10,2),
  suggested_range_high numeric(10,2),
  difference_vs_listing numeric(10,2),
  score               int        not null check (score between 0 and 100),
  decision            buy_decision not null,
  risk_level          risk_level   not null,
  red_flags           jsonb        not null default '[]'::jsonb,
  -- Full breakdown snapshot (also normalized into price_adjustments)
  adjustments         jsonb        not null default '[]'::jsonb,

  created_at          timestamptz not null default now()
);

create index if not exists car_analyses_user_idx on car_analyses (user_id);
create index if not exists car_analyses_created_idx on car_analyses (created_at desc);

-- ---------------------------------------------------------------------------
-- price_adjustments
-- Normalized per-analysis breakdown line items.
-- ---------------------------------------------------------------------------
create table if not exists price_adjustments (
  id            uuid primary key default gen_random_uuid(),
  analysis_id   uuid not null references car_analyses(id) on delete cascade,
  label         text not null,
  amount        numeric(10,2) not null,
  reason        text,
  severity      adjustment_severity not null default 'neutral',
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists price_adjustments_analysis_idx
  on price_adjustments (analysis_id);

-- ---------------------------------------------------------------------------
-- saved_searches
-- A parsed natural-language need the user wants to keep.
-- ---------------------------------------------------------------------------
create table if not exists saved_searches (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid references users(id) on delete cascade,
  raw_text             text,
  budget_min           numeric(10,2),
  budget_max           numeric(10,2),
  usage                text,
  priorities           jsonb not null default '[]'::jsonb,
  avoid                jsonb not null default '[]'::jsonb,
  preferred_body_types jsonb not null default '[]'::jsonb,
  created_at           timestamptz not null default now()
);

create index if not exists saved_searches_user_idx on saved_searches (user_id);

-- ---------------------------------------------------------------------------
-- user_feedback
-- Feedback on an analysis or the product generally.
-- ---------------------------------------------------------------------------
create table if not exists user_feedback (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references users(id) on delete set null,
  analysis_id  uuid references car_analyses(id) on delete set null,
  rating       int check (rating between 1 and 5),
  helpful      boolean,
  comment      text,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- car_terms
-- Glossary content (mirrors src/data/terms.ts) for SEO pages / admin editing.
-- ---------------------------------------------------------------------------
create table if not exists car_terms (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  term          text not null,
  category      text,
  meaning       text not null,
  risk          risk_level not null default 'low',
  price_impact  text,
  check_note    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists users_set_updated_at on users;
create trigger users_set_updated_at before update on users
  for each row execute function set_updated_at();

drop trigger if exists car_terms_set_updated_at on car_terms;
create trigger car_terms_set_updated_at before update on car_terms
  for each row execute function set_updated_at();
