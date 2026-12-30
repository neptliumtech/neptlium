\set ON_ERROR_STOP on
-- Run only in a disposable full-schema rehearsal database.
do $$
declare signature text; rpc oid; role_name text;
begin
  foreach signature in array array[
    'public.post_balanced_journal(uuid,text,uuid,text,uuid,jsonb)',
    'public.reserve_transfer_capital(uuid,text,text)'
  ] loop
    rpc := to_regprocedure(signature);
    if rpc is null then raise exception 'Missing RPC: %', signature; end if;
    foreach role_name in array array['anon','authenticated'] loop
      if has_function_privilege(role_name,rpc,'EXECUTE') then
        raise exception 'Unexpected execution grant: % %',role_name,signature;
      end if;
    end loop;
    if not has_function_privilege('service_role',rpc,'EXECUTE') then
      raise exception 'Missing service grant: %',signature;
    end if;
    if exists(select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid=rpc and a.grantee=0 and a.privilege_type='EXECUTE') then
      raise exception 'PUBLIC execution grant: %',signature;
    end if;
    raise notice 'PASS: effective financial RPC grants: %',signature;
  end loop;
end $$;
