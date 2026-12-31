-- Match the installed routines to reviewed code, including disabled legacy paths.
do $webhook$
declare item record;
begin
  for item in select * from (values
    ('public.claim_provider_webhook_v2(text,public.provider_environment,text)'::regprocedure, '4da190c975263e20f1e26d6e1c6174495d12e22e0b9bf4e7037480967bb5252d'),
    ('public.renew_provider_webhook_v2(text,public.provider_environment,text,uuid)'::regprocedure, 'db7c9b24777cc85254c2e30100d64be1be49a5aeec1c947da443ab7ec24ca736'),
    ('public.finish_provider_webhook_v2(text,public.provider_environment,text,uuid,jsonb)'::regprocedure, '0eb0b9cd86b95e57c5abcb7df2bf21167b94189c212ece668b12137de495bb96'),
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
        and p.prokind = 'f' and p.pronargdefaults = 0 and p.provariadic = 0
        and p.proargnames = case p.proname
          when 'due_scoped_provider_webhooks_v2' then
            array['p_limit','p_provider','p_environment','provider','environment','provider_event_id']
          when 'due_provider_webhooks_v2' then array['p_limit','provider','environment','provider_event_id']
          when 'claim_provider_webhook_v2' then array['p_provider','p_environment','p_provider_event_id']
          when 'renew_provider_webhook_v2' then array['p_provider','p_environment','p_provider_event_id','p_token']
          when 'finish_provider_webhook_v2' then array['p_provider','p_environment','p_provider_event_id','p_token','p_disposition']
          when 'fail_provider_webhook_v2' then array['p_provider','p_environment','p_provider_event_id','p_token','p_error_code']
        end
        and case when p.proname in ('due_provider_webhooks_v2','due_scoped_provider_webhooks_v2') then
          p.proretset and p.prorettype = 'record'::regtype
          and p.proargmodes = array_fill('i'::"char",array[p.pronargs::integer]) || array['t','t','t']::"char"[]
          and p.proallargtypes[p.pronargs+1:p.pronargs+3] =
            array['text'::regtype::oid,'public.provider_environment'::regtype::oid,'text'::regtype::oid]
        else not p.proretset and p.prorettype = 'jsonb'::regtype
          and p.proargmodes is null and p.proallargtypes is null
        end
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
  inbox regclass := 'public.provider_webhook_inbox'::regclass;
  evidence regclass := 'public.provider_observation_evidence_v2'::regclass;
begin
  foreach target in array array['public.stripe_subscription_bindings'::regclass,evidence,inbox] loop
    if (select relowner from pg_catalog.pg_class where oid=target) <> 'postgres'::regrole then
      raise exception 'Webhook owner drift on %', target;
    end if;
    if not (select relrowsecurity from pg_catalog.pg_class where oid = target) then
      raise exception 'Webhook RLS disabled on %', target;
    end if;
    foreach actor in array array['anon','authenticated','service_role'] loop
      if has_table_privilege(actor,target,'SELECT') <> (actor = 'service_role')
         or has_table_privilege(actor,target,'INSERT') <> (actor = 'service_role' and target = inbox)
         or has_table_privilege(actor,target,'UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN')
         or ((actor <> 'service_role' or target <> inbox) and has_any_column_privilege(actor,target,'INSERT'))
         or has_any_column_privilege(actor,target,'UPDATE,REFERENCES')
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
    select from pg_catalog.pg_constraint c
    join pg_catalog.pg_index i on i.indexrelid = c.conindid
    where c.conrelid = evidence and c.contype = 'u' and c.convalidated and not c.condeferrable
      and i.indisvalid and i.indisready and i.indisunique and i.indimmediate
      and pg_catalog.pg_get_constraintdef(c.oid) = 'UNIQUE (inbox_id, tx_hash, log_index)'
  ) or not exists (
    select from pg_catalog.pg_proc p where p.oid = 'public.reject_ledger_mutation()'::regprocedure
      and p.proowner = 'postgres'::regrole and not p.prosecdef and not p.proleakproof
      and p.prorettype = 'trigger'::regtype and p.prokind = 'f' and p.provolatile = 'v'
      and p.proparallel = 'u' and not p.proisstrict and not p.proretset
      and p.proconfig = array['search_path=public, pg_temp']
      and p.prolang = (select oid from pg_catalog.pg_language where lanname='plpgsql')
      and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') = '72171fe484875c383e314a001041aa0c569277b78757deb5a026e185a42f5b32'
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
