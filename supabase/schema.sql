-- =============================================================================
-- HYDROINTEL — Environmental Intelligence Platform
-- Supabase PostgreSQL Schema (Production Serverless Persistence)
-- Created & Developed by ZAYED ZUBAIR
--
-- How to apply:
--   1. Open your Supabase project -> SQL Editor -> New query
--   2. Paste this entire script and click Run
--   3. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables
--      (NEVER expose SUPABASE_SERVICE_ROLE_KEY to the browser or VITE_ variables.)
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Registered Users (server-side scrypt salted password hashes)
create table if not exists public.hydrointel_users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null unique,
  password_salt text not null,
  password_hash text not null,
  city text not null default 'Peshawar',
  organization text not null default '',
  preferences jsonb not null default jsonb_build_object(
    'theme', 'dark',
    'alertTips', true,
    'defaultLocation', 'Peshawar',
    'defaultModel', 'random_forest'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_hydrointel_users_email_lower
  on public.hydrointel_users (lower(email));

-- 2. Persistent Sessions (stores SHA-256 hash of opaque session token only)
create table if not exists public.hydrointel_sessions (
  token_hash text primary key,
  user_id uuid not null references public.hydrointel_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_hydrointel_sessions_user_id
  on public.hydrointel_sessions (user_id);

create index if not exists idx_hydrointel_sessions_expires_at
  on public.hydrointel_sessions (expires_at);

-- 3. Password Reset Codes (stores SHA-256 hash of 6-digit code only)
create table if not exists public.hydrointel_password_reset_codes (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- 4. Saved Flood Predictions (per-user history)
create table if not exists public.hydrointel_predictions (
  id uuid primary key,
  user_id uuid not null references public.hydrointel_users(id) on delete cascade,
  location text not null,
  risk_category text not null check (risk_category in ('Low', 'Moderate', 'High', 'Severe')),
  risk_score integer not null check (risk_score >= 0 and risk_score <= 100),
  model_used text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_hydrointel_predictions_user_created
  on public.hydrointel_predictions (user_id, created_at desc);

-- 5. Saved Assessment Reports (metadata + snapshot payload)
create table if not exists public.hydrointel_reports (
  id text primary key,
  user_id uuid not null references public.hydrointel_users(id) on delete cascade,
  prediction_id text not null,
  title text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_hydrointel_reports_user_created
  on public.hydrointel_reports (user_id, created_at desc);

-- 6. Saved Locations (bookmarked monitoring districts/cities)
create table if not exists public.hydrointel_saved_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.hydrointel_users(id) on delete cascade,
  name text not null,
  region text not null default 'Pakistan',
  lat double precision not null check (lat >= -90 and lat <= 90),
  lng double precision not null check (lng >= -180 and lng <= 180),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_hydrointel_saved_locations_user_name
  on public.hydrointel_saved_locations (user_id, lower(name));

-- 7. Personal Emergency Contacts
create table if not exists public.hydrointel_emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.hydrointel_users(id) on delete cascade,
  name text not null,
  relation text not null,
  phone text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_hydrointel_emergency_contacts_user_created
  on public.hydrointel_emergency_contacts (user_id, created_at desc);

-- =============================================================================
-- Row Level Security (RLS)
-- Enabled on every table with zero public anon policies.
-- Only HYDROINTEL server-side API functions using SUPABASE_SERVICE_ROLE_KEY
-- can access these tables, enforcing session authentication and user_id scoping.
-- =============================================================================

alter table public.hydrointel_users enable row level security;
alter table public.hydrointel_sessions enable row level security;
alter table public.hydrointel_password_reset_codes enable row level security;
alter table public.hydrointel_predictions enable row level security;
alter table public.hydrointel_reports enable row level security;
alter table public.hydrointel_saved_locations enable row level security;
alter table public.hydrointel_emergency_contacts enable row level security;

-- Revoke direct anonymous/authenticated PostgREST access for defense in depth
revoke all on public.hydrointel_users from anon, authenticated;
revoke all on public.hydrointel_sessions from anon, authenticated;
revoke all on public.hydrointel_password_reset_codes from anon, authenticated;
revoke all on public.hydrointel_predictions from anon, authenticated;
revoke all on public.hydrointel_reports from anon, authenticated;
revoke all on public.hydrointel_saved_locations from anon, authenticated;
revoke all on public.hydrointel_emergency_contacts from anon, authenticated;

-- Optional: Clean up expired sessions & reset codes manually or via pg_cron
-- delete from public.hydrointel_sessions where expires_at < now();
-- delete from public.hydrointel_password_reset_codes where expires_at < now();
