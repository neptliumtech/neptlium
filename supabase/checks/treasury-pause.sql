-- Diagnostic only. Keep the external mutation pause in force throughout cutover.
do $pause$
declare
  target regclass;
  actor text;
begin
  foreach target in array array[
    'public.treasury_destinations'::regclass,
    'public.treasury_destination_events'::regclass,
    'public.treasury_destination_challenges'::regclass
  ] loop
    if not (select relrowsecurity from pg_class where oid = target) then
      raise exception 'Treasury RLS disabled on %', target;
    end if;
    foreach actor in array array['anon','authenticated','service_role'] loop
      if has_table_privilege(actor,target,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
         or has_any_column_privilege(actor,target,'INSERT,UPDATE') then
        raise exception 'Direct Treasury write privilege for % on %', actor, target;
      end if;
    end loop;
    -- Include waiting writers and prepared transactions. Plain readers may remain.
    if exists (select from pg_locks where locktype = 'relation'
        and database = (select oid from pg_database where datname = current_database())
        and relation = target and mode <> 'AccessShareLock'
        and pid is distinct from pg_backend_pid()) then
      raise exception 'Concurrent Treasury lock on %', target;
    end if;
  end loop;
  if exists (select from public.treasury_destination_challenges
             where consumed_at is null and expires_at > clock_timestamp()) then
    raise exception 'Outstanding Treasury challenges';
  end if;
end
$pause$;
