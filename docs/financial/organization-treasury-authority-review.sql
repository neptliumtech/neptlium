-- Review-only candidate. No financial execution or ledger mutation.
begin;
create table public.treasury_organization_members (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('viewer','maker','checker','administrator')),
  active boolean not null default false,
  primary key (organization_id,user_id)
);
create table public.treasury_organization_beneficiaries (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  id uuid not null default gen_random_uuid(),
  label text not null check (length(trim(label)) between 1 and 120),
  destination_reference text not null check (length(destination_reference) between 1 and 512),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id,id),
  foreign key (organization_id,created_by) references public.treasury_organization_members(organization_id,user_id)
);
create table public.treasury_organization_requests (
  organization_id uuid not null,
  id uuid not null default gen_random_uuid(),
  beneficiary_id uuid not null,
  maker_id uuid not null,
  amount_atomic numeric(78,0) not null check (amount_atomic > 0),
  asset text not null check (length(asset) between 1 and 32),
  network text not null check (length(network) between 1 and 32),
  created_at timestamptz not null default now(),
  primary key (organization_id,id),
  unique (organization_id,id,maker_id),
  foreign key (organization_id,beneficiary_id) references public.treasury_organization_beneficiaries(organization_id,id),
  foreign key (organization_id,maker_id) references public.treasury_organization_members(organization_id,user_id)
);
create table public.treasury_organization_decisions (
  organization_id uuid not null,
  request_id uuid not null,
  maker_id uuid not null,
  checker_id uuid not null,
  decision text not null check (decision in ('approved_for_review','rejected')),
  created_at timestamptz not null default now(),
  primary key (organization_id,request_id),
  check (maker_id <> checker_id),
  foreign key (organization_id,request_id,maker_id) references public.treasury_organization_requests(organization_id,id,maker_id),
  foreign key (organization_id,checker_id) references public.treasury_organization_members(organization_id,user_id)
);
alter table public.treasury_organization_members enable row level security;
alter table public.treasury_organization_beneficiaries enable row level security;
alter table public.treasury_organization_requests enable row level security;
alter table public.treasury_organization_decisions enable row level security;
revoke all on public.treasury_organization_members, public.treasury_organization_beneficiaries, public.treasury_organization_requests, public.treasury_organization_decisions from public, anon, authenticated, service_role;
-- No grants until authenticated API authority and isolated regression are reviewed.
commit;
