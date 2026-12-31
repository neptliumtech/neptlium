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
begin
  if exists (select from public.treasury_destination_challenges
             where consumed_at is null and expires_at > clock_timestamp()) then
    raise exception 'Outstanding Treasury challenges';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.treasury_command_tickets'::regclass) then
    raise exception 'Ticket RLS disabled';
  end if;
  foreach actor in array array['anon','authenticated','service_role'] loop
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
