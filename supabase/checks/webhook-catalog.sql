-- Match the installed routines to reviewed code, including disabled legacy paths.
do $webhook$
declare item record;
begin
  for item in select * from (values
    ('public.claim_provider_webhook_v2(text,public.provider_environment,text)'::regprocedure, '4da190c975263e20f1e26d6e1c6174495d12e22e0b9bf4e7037480967bb5252d'),
    ('public.renew_provider_webhook_v2(text,public.provider_environment,text,uuid)'::regprocedure, 'db7c9b24777cc85254c2e30100d64be1be49a5aeec1c947da443ab7ec24ca736'),
    ('public.finish_provider_webhook_v2(text,public.provider_environment,text,uuid,jsonb)'::regprocedure, 'd91335f93f5638ee9eb694c67625c104613917f78352864ce4842dbe9cb3dabf'),
    ('public.fail_provider_webhook_v2(text,public.provider_environment,text,uuid,text)'::regprocedure, '5fd82a1f890bf11b1a705fa9c9f9f671809f774accf7896a2be02677a77a859a'),
    ('public.due_provider_webhooks_v2(integer)'::regprocedure, '974565791014974024b96947b355b661f7bb9229962b08b4cd90531e14ead635'),
    ('public.due_scoped_provider_webhooks_v2(integer,text,public.provider_environment)'::regprocedure, '944c4b887ea735a38106090e0c6c1260762502b1e9a287b3538c2c9a670af965'),
    ('public.claim_provider_webhook(text,public.provider_environment,text,integer)'::regprocedure, null::text),
    ('public.complete_provider_webhook(text,public.provider_environment,text)'::regprocedure, null::text),
    ('public.complete_provider_webhook(text,public.provider_environment,text,text,text)'::regprocedure, null::text),
    ('public.fail_provider_webhook(text,public.provider_environment,text,text,integer)'::regprocedure, null::text)
  ) as approved(routine, digest)
  loop
    if has_function_privilege('anon',item.routine,'EXECUTE')
       or has_function_privilege('authenticated',item.routine,'EXECUTE')
       or has_function_privilege('service_role',item.routine,'EXECUTE')
            is distinct from (item.digest is not null) then
      raise exception 'Webhook role drift for %', item.routine;
    end if;
    if item.digest is not null and not exists (
      select from pg_catalog.pg_proc p
      where p.oid = item.routine and p.prosecdef and not p.proleakproof
        and p.proowner = 'postgres'::regrole::oid
        and p.provolatile = 'v' and p.proparallel = 'u' and not p.proisstrict
        and p.prolang = (select oid from pg_catalog.pg_language where lanname = 'plpgsql')
        and p.proconfig = array['search_path=public, pg_temp']
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') = item.digest
    ) then
      raise exception 'Webhook routine drift for %', item.routine;
    end if;
  end loop;
  if (select count(*) from pg_catalog.pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('claim_provider_webhook','complete_provider_webhook','fail_provider_webhook',
        'claim_provider_webhook_v2','renew_provider_webhook_v2','finish_provider_webhook_v2',
        'fail_provider_webhook_v2','due_provider_webhooks_v2','due_scoped_provider_webhooks_v2')) <> 10 then
    raise exception 'Unexpected webhook overload';
  end if;
end
$webhook$;

do $tables$
declare
  target regclass;
  actor text;
  evidence regclass := 'public.provider_observation_evidence_v2'::regclass;
begin
  foreach target in array array['public.stripe_subscription_bindings'::regclass,evidence] loop
    if not (select relrowsecurity from pg_catalog.pg_class where oid = target) then
      raise exception 'Webhook RLS disabled on %', target;
    end if;
    foreach actor in array array['anon','authenticated','service_role'] loop
      if has_table_privilege(actor,target,'SELECT') <> (actor = 'service_role')
         or has_table_privilege(actor,target,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
         or has_any_column_privilege(actor,target,'INSERT,UPDATE,REFERENCES')
         or (actor <> 'service_role' and has_any_column_privilege(actor,target,'SELECT')) then
        raise exception 'Webhook table drift for % on %', actor, target;
      end if;
    end loop;
  end loop;
  if not exists (
    select from pg_catalog.pg_constraint
    where conrelid = evidence and contype = 'c' and convalidated
      and pg_catalog.pg_get_constraintdef(oid) =
        $expected$CHECK ((((evidence -> 'canonical'::text) = 'false'::jsonb) IS TRUE))$expected$
  ) or not exists (
    select from pg_catalog.pg_trigger
    where tgrelid = evidence and tgname = 'provider_observations_no_update_delete'
      and tgtype = 27 and tgenabled in ('O','A') and tgqual is null
      and tgattr = ''::int2vector and tgnargs = 0
      and tgfoid = 'public.reject_ledger_mutation()'::regprocedure
  ) then
    raise exception 'Observation evidence protection drift';
  end if;
end
$tables$;
