-- Run only against a disposable PostgreSQL 17 database.
\set ON_ERROR_STOP on
set statement_timeout = '25s';

create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create table public.profiles(id uuid primary key, created_at timestamptz);
insert into auth.users values ('11111111-1111-4111-8111-111111111111');
insert into public.profiles select id, now() from auth.users;
\ir ../../migrations/20260825051902_identity_principal_provider_subject_foundation.sql
\ir ../../dev-migrations/20261219120000_customer_wallet_test_ownership_evidence.sql

create extension dblink;
select dblink_connect('holder', format('dbname=%L application_name=wallet_holder options=-cstatement_timeout=20000', current_database()));
select dblink_connect('contender', format('dbname=%L application_name=wallet_contender options=-cstatement_timeout=20000', current_database()));

create function pg_temp.fixture(n int, address_id int, ttl interval default interval '5 minutes')
returns public.customer_wallet_test_challenges language sql as $$
  select lpad(to_hex(n),48,'0'), u.id, 'fixture-provider', 'fixture-wallet-' || n,
         '0x' || lpad(to_hex(address_id),40,'0'), 84532, 'TEST',
         encode(sha256(convert_to(u.id::text,'UTF8')),'hex'), lpad(to_hex(n),64,'0'),
         times.expires - interval '5 minutes', times.expires, null::timestamptz
  from auth.users u
  cross join lateral (select date_trunc('milliseconds',clock_timestamp()) + ttl as expires) times
$$;

create function pg_temp.rpc(c public.customer_wallet_test_challenges, consume boolean default false)
returns text language sql as $$
  select format('select public.%I(%L,%L,%L,%L,%L,%L,%L,%L,%L,%L,%L%s)',
    case when consume then 'consume_customer_wallet_test_challenge' else 'issue_customer_wallet_test_challenge' end,
    c.id,c.principal_id,c.provider,c.provider_wallet_id,c.address,c.chain_id,c.environment,c.subject_digest,c.nonce,c.issued_at,c.expires_at,
    case when consume then format(',%L,%L',c.principal_id,repeat('a',64)) else '' end)
$$;

create function pg_temp.expect(label text, actual text, expected text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FAIL %: expected %, got %', label, expected, actual;
  end if;
  raise notice 'PASS %', label;
end;
$$;

create function pg_temp.wait_for_holder()
returns void language plpgsql as $$
declare deadline timestamptz := clock_timestamp() + interval '5 seconds';
begin
  loop
    perform pg_stat_clear_snapshot();
    exit when exists (
      select 1 from pg_stat_activity contender
      join pg_stat_activity holder on holder.pid = any(pg_blocking_pids(contender.pid))
      where contender.application_name = 'wallet_contender' and holder.application_name = 'wallet_holder'
    );
    if clock_timestamp() >= deadline then
      raise exception 'contender did not block on holder';
    end if;
    perform pg_sleep(0.01);
  end loop;
end;
$$;

create function pg_temp.finish_contender()
returns text language plpgsql as $$
declare result text;
begin
  select value into result from dblink_get_result('contender', false) as row(value text);
  result := coalesce(result, split_part(dblink_error_message('contender'), chr(10), 1));
  -- Consume the terminal result before reusing the connection.
  perform value from dblink_get_result('contender', false) as row(value text);
  return result;
end;
$$;

create function pg_temp.expect_denied(actor text, command text)
returns void language plpgsql as $$
declare previous_role text := current_setting('role');
begin
  perform set_config('role', actor, true);
  if current_user::text is distinct from actor then
    raise exception 'expected execution as role %, got %', actor, current_user;
  end if;

  begin
    execute command;
  exception when insufficient_privilege then
    perform set_config('role', previous_role, true);
    raise notice 'PASS insufficient privilege for %', actor;
    return;
  end;

  raise exception 'expected SQLSTATE 42501 for role %', actor;
end;
$$;

do $$
declare
  anon_fixture public.customer_wallet_test_challenges := pg_temp.fixture(6, 6);
  authenticated_fixture public.customer_wallet_test_challenges := pg_temp.fixture(7, 7);
begin
  perform pg_temp.expect_denied('anon', pg_temp.rpc(anon_fixture));
  perform pg_temp.expect_denied('authenticated', pg_temp.rpc(authenticated_fixture));
  perform pg_temp.expect_denied('anon', 'select * from public.customer_wallet_test_challenges');
  perform pg_temp.expect_denied('authenticated', 'select * from public.customer_wallet_test_ownership_proofs');
  perform pg_temp.expect_denied('service_role', 'delete from public.customer_wallet_test_ownership_proofs');
  perform pg_temp.expect_denied('service_role', 'update public.customer_wallet_test_challenges set consumed_at=null');
end;
$$;

select dblink_exec('contender', 'set role service_role');
select dblink_exec('holder', 'set role service_role');

-- Both calls can see an active identity. The contender reaches the unique index
-- before expiry and resumes only after the uncommitted competing insert rolls back.
do $$
declare c public.customer_wallet_test_challenges := pg_temp.fixture(1, 1, interval '9 seconds');
begin
  perform dblink_exec('holder', 'begin');
  perform value from dblink('holder', pg_temp.rpc(c)) as row(value text);
  perform pg_temp.expect('started competing issuance', dblink_send_query('contender', pg_temp.rpc(c))::text, '1');
  perform pg_temp.wait_for_holder();
  if clock_timestamp() >= c.expires_at then
    raise exception 'expiry fixture elapsed before confirming its blocking transaction';
  end if;
  perform pg_sleep_until(c.expires_at);
  perform dblink_exec('holder', 'rollback');
  perform pg_temp.expect('issuance rejects after uniqueness wait', pg_temp.finish_contender(),
    'ERROR:  test wallet challenge expired during issuance');
  perform pg_temp.expect('expired issuance record absent',
    (select count(*)::text from public.customer_wallet_test_challenges where id=c.id), '0');
end;
$$;

-- A second connection waits on the challenge row and sees the first commit.
do $$
declare c public.customer_wallet_test_challenges := pg_temp.fixture(2, 2);
begin
  perform value from dblink('holder', pg_temp.rpc(c)) as row(value text);
  perform dblink_exec('holder', 'begin');
  perform pg_temp.expect('first consumption', (select value from dblink('holder', pg_temp.rpc(c,true)) as row(value text)), 'BOUND');
  perform pg_temp.expect('started competing consumption', dblink_send_query('contender', pg_temp.rpc(c,true))::text, '1');
  perform pg_temp.wait_for_holder();
  perform dblink_exec('holder', 'commit');
  perform pg_temp.expect('second consumption sees committed consumption', pg_temp.finish_contender(), 'CONSUMED');
  perform pg_temp.expect('one proof for concurrent consumption',
    (select count(*)::text from public.customer_wallet_test_ownership_proofs where challenge_id=c.id), '1');
end;
$$;

-- A different challenge waits on the uncommitted proof address. It expires
-- before the first transaction rolls back, so neither proof can persist.
do $$
declare first public.customer_wallet_test_challenges := pg_temp.fixture(3, 3);
declare second public.customer_wallet_test_challenges := pg_temp.fixture(4, 3, interval '9 seconds');
begin
  perform value from dblink('holder', pg_temp.rpc(first)) as row(value text);
  perform value from dblink('holder', pg_temp.rpc(second)) as row(value text);
  perform dblink_exec('holder', 'begin');
  perform pg_temp.expect('first proof staged', (select value from dblink('holder', pg_temp.rpc(first,true)) as row(value text)), 'BOUND');
  perform pg_temp.expect('started competing proof', dblink_send_query('contender', pg_temp.rpc(second,true))::text, '1');
  perform pg_temp.wait_for_holder();
  if clock_timestamp() >= second.expires_at then
    raise exception 'expiry fixture elapsed before confirming its blocking transaction';
  end if;
  perform pg_sleep_until(second.expires_at);
  perform dblink_exec('holder', 'rollback');
  perform pg_temp.expect('consumption rejects after proof uniqueness wait', pg_temp.finish_contender(),
    'ERROR:  test wallet challenge expired during consumption');
  perform pg_temp.expect('both proof writes rolled back',
    (select count(*)::text from public.customer_wallet_test_ownership_proofs where challenge_id in (first.id,second.id)), '0');
  perform pg_temp.expect('both challenges remain unconsumed',
    (select count(*)::text from public.customer_wallet_test_challenges where id in (first.id,second.id) and consumed_at is null), '2');
end;
$$;

-- Revocation holds the identity row before consumption can lock and verify it.
do $$
declare c public.customer_wallet_test_challenges := pg_temp.fixture(5, 5);
begin
  perform value from dblink('holder', pg_temp.rpc(c)) as row(value text);
  perform dblink_exec('holder', 'reset role');
  perform dblink_exec('holder', 'begin');
  perform dblink_exec('holder', format(
    'update public.identity_provider_subjects set status=%L, revoked_at=now() where principal_id=%L',
    'REVOKED', c.principal_id));
  perform pg_temp.expect('started consumption during revocation', dblink_send_query('contender', pg_temp.rpc(c,true))::text, '1');
  perform pg_temp.wait_for_holder();
  perform dblink_exec('holder', 'commit');
  perform pg_temp.expect('consumption denies revoked identity', pg_temp.finish_contender(), 'INACTIVE');
  perform pg_temp.expect('revoked identity has no new proof',
    (select count(*)::text from public.customer_wallet_test_ownership_proofs where challenge_id=c.id), '0');
end;
$$;

select dblink_disconnect('holder');
select dblink_disconnect('contender');

-- Scale the same disposable catalog (no planner overrides). The actual
-- lock statements from both RPC bodies must use the native auth UUID key.
-- The earlier fixture uses a single auth user; seed only after it completes.
insert into auth.users(id)
select md5('wallet-index-fixture-' || n)::uuid from generate_series(1,5000) n;
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.identity_principals(id)
select id from auth.users where id <> '11111111-1111-4111-8111-111111111111';
insert into public.identity_provider_subjects(principal_id,provider,provider_subject)
select id,'SUPABASE_AUTH',id::text from auth.users
where id <> '11111111-1111-4111-8111-111111111111';
-- A malformed mapping must deny, not throw an invalid UUID error or alias
-- the canonical user through PostgreSQL's permissive UUID input syntax.
insert into public.identity_principals(id) values
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
insert into public.identity_provider_subjects(principal_id,provider,provider_subject) values
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','SUPABASE_AUTH','not-a-uuid'),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','SUPABASE_AUTH','AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA');
analyze auth.users;
analyze public.identity_principals;
analyze public.identity_provider_subjects;

do $$
declare
  subject text := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  digest text := encode(sha256(convert_to(subject,'UTF8')),'hex');
  item record;
  start_marker constant text := 'perform 1 from public.identity_principals p';
  end_marker constant text := 'for share of p,s,u;';
  body text;
  query text;
  plan jsonb;
  has_auth_index boolean;
  has_growing_seq_scan boolean;
  issued timestamptz := date_trunc('milliseconds',clock_timestamp());
begin
  -- Extract the actual two RPC lock statements, instead of hand-copying an
  -- optimized query that could diverge from the function body. Fail closed
  -- if the statement boundaries are no longer unique.
  for item in select * from (values
    ('issue', 'public.issue_customer_wallet_test_challenge(text,uuid,text,text,text,integer,text,text,text,timestamptz,timestamptz)'::regprocedure),
    ('consume', 'public.consume_customer_wallet_test_challenge(text,uuid,text,text,text,integer,text,text,text,timestamptz,timestamptz,text,text)'::regprocedure)
  ) as statements(kind,fn) loop
    select prosrc into strict body from pg_catalog.pg_proc where oid=item.fn;
    if (length(body)-length(replace(body,start_marker,''))) <> length(start_marker)
       or (length(body)-length(replace(body,end_marker,''))) <> length(end_marker) then
      raise exception 'unable to locate unique identity lock query for %',item.kind;
    end if;
    query := 'select 1 from public.identity_principals p' ||
      split_part(split_part(body,start_marker,2),end_marker,1) || 'for share of p,s,u';
    if item.kind='issue' then
      query := replace(replace(query,'p_principal',format('%L::uuid',subject)),
        'p_subject_digest',format('%L',digest));
    else
      query := replace(replace(query,'c.principal_id',format('%L::uuid',subject)),
        'p_authenticated_subject',format('%L',subject));
    end if;
    execute 'explain (analyze, format json) ' || query into plan;
    with recursive nodes(node) as (
      select plan->0->'Plan'
      union all
      select child.value from nodes
      cross join lateral jsonb_array_elements(coalesce(nodes.node->'Plans','[]'::jsonb)) child
    )
    select coalesce(bool_or(node->>'Index Name'='users_pkey'),false),
      coalesce(bool_or(node->>'Node Type'='Seq Scan' and node->>'Relation Name' in
        ('users','identity_principals','identity_provider_subjects')),false)
    into has_auth_index,has_growing_seq_scan from nodes;
    if not has_auth_index or has_growing_seq_scan or (plan->0->'Plan'->>'Actual Rows') is distinct from '1' then
      raise exception 'identity lock plan for % did not use bounded indexed lookup: %',item.kind,plan;
    end if;
    raise notice 'PASS % identity lock plan uses auth.users_pkey at 5000+ rows',item.kind;
  end loop;

  for item in select principal_id,provider_subject from public.identity_provider_subjects
    where principal_id in ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','cccccccc-cccc-4ccc-8ccc-cccccccccccc') loop
    begin
      perform public.issue_customer_wallet_test_challenge(
        repeat('d',48),item.principal_id,'fixture-provider','fixture-wallet-malformed',
        '0x'||repeat('d',40),84532,'TEST',
        encode(sha256(convert_to(item.provider_subject,'UTF8')),'hex'),repeat('d',64),
        issued,issued+interval '5 minutes');
      raise exception 'unexpectedly admitted noncanonical Supabase subject';
    exception when raise_exception then
      if sqlerrm <> 'test wallet identity unavailable' then raise; end if;
    end;
  end loop;
  perform pg_temp.expect('noncanonical subjects cannot issue a challenge',
    (select count(*)::text from public.customer_wallet_test_challenges where id=repeat('d',48)),'0');

  -- Execute the real issue/consume path with the populated catalog.
  perform public.issue_customer_wallet_test_challenge(repeat('e',48),subject::uuid,
    'fixture-provider','fixture-wallet-scaled','0x'||repeat('e',40),84532,'TEST',
    digest,repeat('e',64),issued,issued+interval '5 minutes');
  perform pg_temp.expect('scaled canonical challenge consumes once',
    public.consume_customer_wallet_test_challenge(repeat('e',48),subject::uuid,
      'fixture-provider','fixture-wallet-scaled','0x'||repeat('e',40),84532,'TEST',
      digest,repeat('e',64),issued,issued+interval '5 minutes',subject,repeat('a',64)),'BOUND');
  perform pg_temp.expect('scaled canonical challenge is replay-safe',
    public.consume_customer_wallet_test_challenge(repeat('e',48),subject::uuid,
      'fixture-provider','fixture-wallet-scaled','0x'||repeat('e',40),84532,'TEST',
      digest,repeat('e',64),issued,issued+interval '5 minutes',subject,repeat('a',64)),'CONSUMED');
end;
$$;
