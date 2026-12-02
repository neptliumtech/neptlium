-- Contain legacy browser write authority on public tables.
--
-- The 20260710 remote-schema baseline granted ALL on every public table to the
-- browser roles (anon, authenticated) and set default privileges so every new
-- table inherited the same grants. Row-level security became the only barrier,
-- and several legacy owner policies let a customer write server-owned state
-- directly through the Data API:
--   * transfer_aliases / withdrawal_addresses: the owner could insert or update
--     verified_at, self-verifying a transfer or withdrawal destination, and anon
--     could read every verified transfer destination.
--   * aliases: anon could enumerate every user_id to alias mapping.
--   * user_deposit_intents: the owner could insert a deposit intent with a
--     self-chosen status.
--   * trusted_devices: the owner could forge device evidence that Admin shows as
--     security state.
--   * notifications: the owner could insert notifications and rewrite any
--     column, including server-authored title and body.
--   * organizations: the owner could rewrite every organization column, which
--     blocks adding server-owned authority columns there.
--   * payment_intents: a dead owner INSERT policy (the grant was already
--     SELECT-only) and leads: an anonymous INSERT policy with no caller.
--
-- These tables hold no rows in Production or Dev and no browser code reads or
-- writes them; the API reaches them with the service role. This migration
-- removes the write policies, leaves browser roles least-privilege grants,
-- stops new tables from inheriting browser grants, and requires a multi-factor
-- (aal2) session for treasury commands.
--
-- Preserved: authenticated owner read projections (still governed by RLS),
-- authenticated insert/update of the owner's onboarding draft, authenticated
-- update of notifications.read_at only, anon/authenticated read of the public
-- reference tables (assets, market_signals, protocols, whale_signals), and every
-- service_role grant. No table is dropped, no row is changed, and RLS stays
-- enabled. profiles was contained separately (#109) and is not touched here.
--
-- New public tables no longer receive any anon/authenticated privilege by
-- default. A table that browsers must reach needs an explicit, reviewed grant
-- in the migration that creates it, alongside its RLS policies.

begin;

-- 1. Browser write and public-read policies on legacy authority tables.
drop policy if exists "transfer_aliases_insert_own" on public.transfer_aliases;
drop policy if exists "transfer_aliases_update_own" on public.transfer_aliases;
drop policy if exists "transfer_aliases_delete_own" on public.transfer_aliases;
drop policy if exists "transfer_aliases_select_verified" on public.transfer_aliases;

drop policy if exists "withdrawal_addresses_insert_own" on public.withdrawal_addresses;
drop policy if exists "withdrawal_addresses_update_own" on public.withdrawal_addresses;
drop policy if exists "withdrawal_addresses_delete_own" on public.withdrawal_addresses;

drop policy if exists "Anyone can read aliases" on public.aliases;
drop policy if exists "User can insert own alias" on public.aliases;
drop policy if exists "User can update own alias" on public.aliases;

drop policy if exists "Users can insert own deposits" on public.user_deposit_intents;

drop policy if exists "trusted_devices_insert_own" on public.trusted_devices;
drop policy if exists "trusted_devices_update_own" on public.trusted_devices;

drop policy if exists "notifications_insert_own" on public.notifications;

drop policy if exists "organizations_update_own" on public.organizations;

drop policy if exists "User can create payment intent" on public.payment_intents;

drop policy if exists "leads_insert_public" on public.leads;

-- 2. Reset browser-role privileges on every legacy public table that carries
-- them. Tables created after the baseline already revoke browser roles in the
-- migration that creates them; profiles is governed by #109.
revoke all privileges on table
  public.account_balances,
  public.aliases,
  public.assets,
  public.audit_logs,
  public.capital_allocation_requests,
  public.crypto_deposit_events,
  public.custody_addresses,
  public.deposit_addresses,
  public.deposits,
  public.documents,
  public.holdings,
  public.investment_portfolios,
  public.leads,
  public.ledger_entries,
  public.login_history,
  public.market_signals,
  public.notifications,
  public.onboarding_drafts,
  public.onchain_transactions,
  public.organizations,
  public.payment_intents,
  public.platform_deposit_addresses,
  public.portfolios,
  public.protocols,
  public.provider_events,
  public.rebalancing_events,
  public.risk_scores,
  public.strategies,
  public.strategy_allocations,
  public.subscriptions,
  public.theses,
  public.thesis_criteria,
  public.thesis_decisions,
  public.thesis_evaluations,
  public.thesis_evidence,
  public.thesis_revealed_observations,
  public.transactions,
  public.transfer_aliases,
  public.trusted_devices,
  public.user_deposit_intents,
  public.user_roles,
  public.wallet_transactions,
  public.wallets,
  public.whale_signals,
  public.withdrawal_addresses,
  public.withdrawal_requests,
  public.yields
from anon, authenticated;

-- 3. authenticated keeps its existing owner read projection, still filtered by
-- RLS. transfer_aliases, withdrawal_addresses, aliases, user_deposit_intents and
-- audit_logs are deliberately absent: browser roles have no access to them.
-- leads, deposits, deposit_addresses, onchain_transactions and
-- platform_deposit_addresses carry deny-all (false) read policies, so no grant
-- is restored there either.
grant select on table
  public.account_balances,
  public.assets,
  public.capital_allocation_requests,
  public.crypto_deposit_events,
  public.custody_addresses,
  public.documents,
  public.holdings,
  public.investment_portfolios,
  public.ledger_entries,
  public.login_history,
  public.market_signals,
  public.notifications,
  public.onboarding_drafts,
  public.organizations,
  public.payment_intents,
  public.portfolios,
  public.protocols,
  public.provider_events,
  public.rebalancing_events,
  public.risk_scores,
  public.strategies,
  public.strategy_allocations,
  public.subscriptions,
  public.theses,
  public.thesis_criteria,
  public.thesis_decisions,
  public.thesis_evaluations,
  public.thesis_evidence,
  public.thesis_revealed_observations,
  public.transactions,
  public.trusted_devices,
  public.user_roles,
  public.wallet_transactions,
  public.wallets,
  public.whale_signals,
  public.withdrawal_requests,
  public.yields
to authenticated;

-- anon reads public reference data only (policies: using (true)).
grant select on table
  public.assets,
  public.market_signals,
  public.protocols,
  public.whale_signals
to anon;

-- Onboarding drafts stay a direct-Supabase owner surface: owner-scoped
-- select/insert/update policies remain; no delete, no authority columns.
grant insert, update on table public.onboarding_drafts to authenticated;

-- Owners may only mark their own notifications read. notifications_update_own
-- still scopes rows to auth.uid(); this column grant scopes the columns.
grant update (read_at) on table public.notifications to authenticated;

-- 4. New tables and sequences created by postgres in public no longer inherit
-- browser-role privileges. Function EXECUTE defaults were already revoked from
-- anon/authenticated by 20260724045915. service_role defaults are unchanged.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- 5. Treasury commands require a multi-factor (aal2) Supabase Auth session.
-- Same signature, owner, security and search_path as 20260913123000; the only
-- change is the fail-closed assurance check. The five treasury destination
-- commands call this function first and inherit the requirement.
create or replace function public.assert_treasury_super_admin(p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_principal_id uuid := public.current_authenticated_principal_id();
begin
  if v_principal_id is null or v_principal_id is distinct from p_actor_id then
    raise exception 'treasury command actor does not match authenticated principal';
  end if;

  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'treasury command requires multi-factor authentication (aal2)';
  end if;

  if not exists (
    select 1
    from public.user_roles r
    where r.user_id = v_principal_id
      and r.role = 'super_admin'
  ) then
    raise exception 'treasury command requires super_admin';
  end if;

  if exists (
    select 1
    from public.profiles p
    where p.id = v_principal_id
      and p.compliance_status in ('suspended', 'revoked')
  ) then
    raise exception 'treasury command actor is inactive';
  end if;
end
$$;

revoke all on function public.assert_treasury_super_admin(uuid) from public, anon, service_role;
grant execute on function public.assert_treasury_super_admin(uuid) to authenticated;

commit;
