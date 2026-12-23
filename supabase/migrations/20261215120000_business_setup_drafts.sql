-- A private application draft has no platform-owner or financial authority.
create table public.business_setup_drafts (
  applicant_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null check (revision > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 16384),
  updated_at timestamptz not null default now()
);

alter table public.business_setup_drafts enable row level security;
revoke all on table public.business_setup_drafts from public, anon, authenticated, service_role;
grant select, insert, update on table public.business_setup_drafts to service_role;
