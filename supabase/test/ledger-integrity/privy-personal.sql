\set ON_ERROR_STOP on
begin;
\ir ../../../docs/financial/privy-personal-review.sql
do $$
declare
  u uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  portfolio uuid;
  wallet uuid;
  addr uuid;
  rpc regprocedure := 'public.inspect_personal_privy_binding(uuid,uuid,text,text)';
begin
  if has_function_privilege('authenticated',rpc,'EXECUTE') or has_function_privilege('anon',rpc,'EXECUTE')
     or not has_function_privilege('service_role',rpc,'EXECUTE')
     or has_table_privilege('service_role','public.privy_wallet_references','INSERT,UPDATE,DELETE,SELECT')
     then raise exception 'incorrect Privy grants'; end if;
  insert into auth.users(id,email) values (u,'privy-owner@example.invalid'),(stranger,'privy-other@example.invalid');
  insert into public.investment_portfolios(profile_id) values (u) returning id into portfolio;
  insert into public.wallets(portfolio_id,profile_id,provider) values (portfolio,u,'privy') returning id into wallet;
  insert into public.custody_addresses(wallet_id,profile_id,provider,asset,network,address)
    values (wallet,u,'privy','USDC','BASE-SEPOLIA','0x'||repeat('a',40)) returning id into addr;
  insert into public.privy_wallet_references values (wallet,addr,'test_app','fixture','testnet',84532,now(),null);
  if (select count(*) from public.inspect_personal_privy_binding(u,u,'test_app','fixture')) <> 1
     then raise exception 'missing valid binding'; end if;
  if exists(select from public.inspect_personal_privy_binding(stranger,u,'test_app','fixture'))
     or exists(select from public.inspect_personal_privy_binding(u,stranger,'test_app','fixture'))
     or exists(select from public.inspect_personal_privy_binding(u,u,'other','fixture'))
     then raise exception 'cross-boundary lookup'; end if;
  update public.custody_addresses set network='BASE' where id=addr;
  if exists(select from public.inspect_personal_privy_binding(u,u,'test_app','fixture'))
    then raise exception 'wrong chain'; end if;
  update public.custody_addresses set network='BASE-SEPOLIA' where id=addr;
  update public.privy_wallet_references set revoked_at=now() where wallet_id=wallet;
  if exists(select from public.inspect_personal_privy_binding(u,u,'test_app','fixture'))
    then raise exception 'revoked binding'; end if;
  raise notice 'PASS: isolated personal Privy binding, network, owner, app, grants and revocation';
end $$;

do $$
declare
  u uuid := gen_random_uuid();
  other_user uuid := gen_random_uuid();
  portfolio uuid;
  wallet uuid;
  addr uuid;
  rpc regprocedure := 'public.inspect_production_personal_privy_binding(uuid,uuid,text)';
begin
  if has_function_privilege('authenticated',rpc,'EXECUTE') or has_function_privilege('anon',rpc,'EXECUTE')
     or not has_function_privilege('service_role',rpc,'EXECUTE')
     then raise exception 'incorrect production inspection grants'; end if;
  insert into auth.users(id,email) values (u,'binding-owner@example.invalid'),(other_user,'binding-other@example.invalid');
  insert into public.investment_portfolios(profile_id) values (u) returning id into portfolio;
  insert into public.wallets(portfolio_id,profile_id,provider) values (portfolio,u,'privy') returning id into wallet;
  insert into public.custody_addresses(wallet_id,profile_id,provider,asset,network,address)
    values (wallet,u,'privy','USDC','BASE','0x'||repeat('b',40)) returning id into addr;
  insert into public.privy_wallet_references values
    (wallet,addr,'live_app','fixture','production',8453,now(),null,u,u,
     'did:privy:fixture','quorum','0x'||repeat('b',40),array['policy']);
  if (select count(*) from public.inspect_production_personal_privy_binding(u,u,'live_app')
      where "expectedPolicyIds"=array['policy'] and "principalId"=u and "walletId"='fixture')<>1
    then raise exception 'expected one production binding'; end if;
  if exists(select from public.inspect_production_personal_privy_binding(other_user,u,'live_app'))
    or exists(select from public.inspect_production_personal_privy_binding(u,other_user,'live_app'))
    or exists(select from public.inspect_production_personal_privy_binding(u,u,'test_app'))
    or exists(select from public.inspect_personal_privy_binding(u,u,'live_app','fixture'))
    then raise exception 'cross-owner or cross-environment access'; end if;
  update public.custody_addresses set address='0x'||repeat('c',40) where id=addr;
  if exists(select from public.inspect_production_personal_privy_binding(u,u,'live_app'))
    then raise exception 'changed address accepted'; end if;
  update public.custody_addresses set address='0x'||repeat('b',40) where id=addr;
  update public.privy_wallet_references set revoked_at=now() where wallet_id=wallet;
  if exists(select from public.inspect_production_personal_privy_binding(u,u,'live_app'))
    then raise exception 'revoked production evidence accepted'; end if;
  raise notice 'PASS: production-shape personal binding, ownership, address drift and revocation';
end $$;
rollback;
