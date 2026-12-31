-- Run under the mutation pause with catalog and challenge visibility.
-- Raises on missing signatures, unexpected overloads or effective grant drift.
do $check$
declare
  legacy oid[] := array[
    'public.create_treasury_destination_candidate(uuid,text,text,text,text,text,text,text,text,text,text)'::regprocedure,
    'public.issue_treasury_destination_challenge(uuid,uuid,text,text,text)'::regprocedure,
    'public.consume_treasury_destination_challenge(uuid,uuid,uuid,text,text,text,text,text,text,text)'::regprocedure,
    'public.transition_treasury_destination(uuid,uuid,text,text,text,text)'::regprocedure,
    'public.record_treasury_destination_verification_failure(uuid,uuid,uuid,text,text,text,text)'::regprocedure
  ];
  stage oid := 'public.stage_treasury_command(text,jsonb)'::regprocedure;
  redeem oid := 'public.execute_treasury_command(uuid)'::regprocedure;
  actor text;
  fn record;
  protected_table regclass;
begin
  if (select relowner from pg_catalog.pg_class where oid = 'public.treasury_command_tickets'::regclass)
      is distinct from 'postgres'::regrole::oid then
    raise exception 'Treasury ticket owner drift';
  end if;
  if exists (select from public.treasury_command_tickets where expires_at > clock_timestamp()) then
    raise exception 'Outstanding Treasury tickets';
  end if;
  if exists (select from pg_catalog.pg_locks where locktype = 'relation'
      and database = (select oid from pg_catalog.pg_database where datname = current_database())
      and relation = 'public.treasury_command_tickets'::regclass
      and mode <> 'AccessShareLock' and pid is distinct from pg_backend_pid()) then
    raise exception 'Concurrent Treasury ticket lock';
  end if;
  -- Pin pg_proc.prosrc bytes from the two reviewed Treasury migrations.
  -- A recorded version or unchanged signature cannot certify a function body.
  for fn in
    select * from (values
      ('create_treasury_destination_candidate', 'p_actor_id,p_request_id,p_idempotency_key,p_request_digest,p_asset,p_network,p_network_identifier,p_environment,p_address,p_normalized_address,p_address_format', 'public.treasury_destinations', 'ca4468f51a66f6c8dbdac4bb6429649c4ca97bd6550b7e3e829701887c9b5d71', 'public, pg_temp'),
      ('issue_treasury_destination_challenge', 'p_destination_id,p_actor_id,p_request_id,p_idempotency_key,p_request_digest', 'public.treasury_destination_challenges', 'c56dbe57328aeb123604d9b76de35a87c97db9061056efdabec34c89217bec21', 'pg_catalog, public, pg_temp'),
      ('consume_treasury_destination_challenge', 'p_challenge_id,p_destination_id,p_actor_id,p_request_id,p_idempotency_key,p_request_digest,p_nonce_digest,p_message_digest,p_verification_method,p_evidence_digest', 'public.treasury_destinations', 'b1d2040a08d3c878c1bd560fba7c5d2bb21e4d27c56f644e0065a59af910d7e1', 'pg_catalog, public, pg_temp'),
      ('transition_treasury_destination', 'p_destination_id,p_actor_id,p_request_id,p_idempotency_key,p_request_digest,p_operation', 'public.treasury_destinations', '6516f1303ae80f17e41bc37a2019d88daa2e8d96ed986640a8221a4722cfe8fb', 'public, pg_temp'),
      ('record_treasury_destination_verification_failure', 'p_challenge_id,p_destination_id,p_actor_id,p_request_id,p_idempotency_key,p_request_digest,p_failure_code', 'public.treasury_destination_challenges', '7bacf5b42f3866c46d7e5a815bda5db6e851b5781dad0a4b3a524543b44113cd', 'public, pg_temp'),
      ('treasury_ownership_message', 'v_destination,p_actor_id,v_id,v_nonce,v_issued_at,v_expires_at', 'text', '1a870e0644651e16b2f776a7c74bd22df08e2f52472db823be2cc76bdc035604', 'pg_catalog, pg_temp'),
      ('stage_treasury_command', 'p_operation,p_arguments', 'uuid', '584b139b15e6539be7a97a7bfeb2f67732901cff7a0836fa9b8edb35b397ceea', 'pg_catalog, pg_temp'),
      ('execute_treasury_command', 'p_ticket', 'jsonb', '633e92bab20999cf2acdcd1adfc8793b9e6e022dd4d7583376f914781a440efc', 'pg_catalog, pg_temp')
    ) as expected(name, args, result_type, digest, path)
  loop
    if (select count(*) from pg_catalog.pg_proc p
        where p.pronamespace = 'public'::regnamespace and p.proname = fn.name) <> 1
       or not exists (
         select from pg_catalog.pg_proc p
         join pg_catalog.pg_language l on l.oid = p.prolang
         where p.pronamespace = 'public'::regnamespace and p.proname = fn.name
           and p.prokind = 'f' and not p.proleakproof
           and p.proargnames = string_to_array(fn.args, ',')
           and p.pronargdefaults = 0 and p.prorettype = fn.result_type::regtype
           and p.proparallel = 'u' and not p.proretset
           and p.proisstrict = (fn.name = 'treasury_ownership_message')
           and p.provolatile::text = case when fn.name = 'treasury_ownership_message' then 's' else 'v' end
           and p.prosecdef = (fn.name <> 'treasury_ownership_message')
           and l.lanname = case when fn.name = 'treasury_ownership_message' then 'sql' else 'plpgsql' end
           and p.proconfig = array['search_path=' || fn.path]
           and p.proowner = 'postgres'::regrole::oid
           and encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') = fn.digest
       ) then
      raise exception 'Treasury definition drift for %', fn.name;
    end if;
  end loop;
  if exists (select from public.treasury_destination_challenges
             where consumed_at is null and expires_at > clock_timestamp()) then
    raise exception 'Outstanding Treasury challenges';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.treasury_command_tickets'::regclass) then
    raise exception 'Ticket RLS disabled';
  end if;
  foreach actor in array array['anon','authenticated','service_role'] loop
    foreach protected_table in array array[
      'public.treasury_destinations'::regclass,
      'public.treasury_destination_challenges'::regclass,
      'public.treasury_destination_events'::regclass
    ] loop
      if not (select relrowsecurity from pg_catalog.pg_class where oid = protected_table)
         or has_table_privilege(actor, protected_table, 'SELECT') <> (actor = 'service_role')
         or has_table_privilege(actor, protected_table, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         or has_any_column_privilege(actor, protected_table, 'INSERT,UPDATE,REFERENCES')
         or (actor <> 'service_role' and has_any_column_privilege(actor, protected_table, 'SELECT')) then
        raise exception 'Treasury table drift for % on %', actor, protected_table;
      end if;
    end loop;
    if has_table_privilege(actor,'public.treasury_command_tickets','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
       or has_any_column_privilege(actor,'public.treasury_command_tickets','SELECT,INSERT,UPDATE,REFERENCES') then
      raise exception 'Direct ticket access for %', actor;
    end if;
    for fn in
      select oid, proname from pg_proc where pronamespace = 'public'::regnamespace
      and proname in (select proname from pg_proc where oid = any(legacy) or oid in (stage,redeem))
    loop
      if (fn.oid <> all(legacy) and fn.oid not in (stage,redeem))
         or has_function_privilege(actor,fn.oid,'EXECUTE') is distinct from
            ((fn.oid = stage and actor = 'service_role') or
             (fn.oid = redeem and actor = 'authenticated')) then
        raise exception 'Unexpected Treasury authority for % on %', actor, fn.proname;
      end if;
    end loop;
  end loop;
end
$check$;
