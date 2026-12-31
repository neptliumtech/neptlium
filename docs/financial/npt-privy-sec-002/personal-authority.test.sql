-- Execute after candidate in the same SERIALIZABLE transaction, with disposable fixture identity rows.
-- Do not execute on production. Caller must ROLLBACK.
insert into public.identity_principals(id,status) values
 ('a7502000-0000-4000-8000-000000000001','ACTIVE'),
 ('a7502000-0000-4000-8000-000000000002','ACTIVE');
insert into public.identity_provider_subjects(principal_id,provider,provider_subject,status) values
 ('a7502000-0000-4000-8000-000000000001','SUPABASE_AUTH','a7502000-0000-4000-8000-000000000011','ACTIVE'),
 ('a7502000-0000-4000-8000-000000000002','SUPABASE_AUTH','a7502000-0000-4000-8000-000000000022','ACTIVE');

do $$ begin
 if has_schema_privilege('anon','npt_privy_personal','USAGE') or
    has_schema_privilege('authenticated','npt_privy_personal','USAGE') or
    has_table_privilege('authenticated','npt_privy_personal.bindings','SELECT') or
    has_function_privilege('authenticated','npt_privy_personal.consume(text,uuid,uuid,jsonb,text,timestamptz,timestamptz,text,timestamptz)','EXECUTE') or
    has_table_privilege('service_role','npt_privy_personal.events','UPDATE') or
    has_table_privilege('service_role','npt_privy_personal.events','DELETE')
 then raise exception 'ACL contract failed'; end if;
end $$;
set local role service_role;
do $$
declare
 p uuid:='a7502000-0000-4000-8000-000000000001'; s uuid:='a7502000-0000-4000-8000-000000000011';
 p2 uuid:='a7502000-0000-4000-8000-000000000002'; s2 uuid:='a7502000-0000-4000-8000-000000000022';
 ctx jsonb:=jsonb_build_object('domain','personal','environment','development','chain_id',84532,
 'app_id','fixture_app','privy_user_id','did:privy:fixture','wallet_id','fixture_wallet','owner_quorum_id','fixture_quorum',
 'address','0x'||repeat('a',40),'policy_digest',repeat('1',64),'approval_digest',repeat('2',64),'evidence_digest',repeat('3',64));
 a jsonb; b jsonb; bid uuid; result text;
begin
 if not npt_privy_personal.valid_context(ctx) or npt_privy_personal.valid_context(ctx||'{"domain":"business"}'::jsonb)
 or npt_privy_personal.valid_context(ctx||'{"environment":"production"}'::jsonb)
 or npt_privy_personal.valid_context(ctx||'{"chain_id":8453}'::jsonb)
 or npt_privy_personal.valid_context(ctx||'{"wallet_id":7}'::jsonb)
 or npt_privy_personal.valid_context(ctx||'{"unknown":true}'::jsonb) then raise exception 'scope validation failed'; end if;
 begin
   perform npt_privy_personal.issue(repeat('c',48),p,s2,ctx,repeat('a',64),clock_timestamp());
   raise exception 'foreign subject accepted';
 exception when insufficient_privilege then null; end;
 begin
   perform npt_privy_personal.issue(repeat('c',48),p,s,ctx,repeat('a',64),clock_timestamp()-interval '61 seconds');
   raise exception 'stale evidence accepted';
 exception when insufficient_privilege then null; end;
 a:=npt_privy_personal.issue(repeat('a',48),p,s,ctx,repeat('a',64),clock_timestamp());
 result:=npt_privy_personal.consume(a->>'id',p2,s2,ctx,a->>'nonce',(a->>'issued_at')::timestamptz,(a->>'expires_at')::timestamptz,repeat('b',64),clock_timestamp());
 if result<>'CONFLICT' then raise exception 'foreign challenge accepted: %',result; end if;
 result:=npt_privy_personal.consume(a->>'id',p,s,ctx||jsonb_build_object('policy_digest',repeat('4',64)),a->>'nonce',(a->>'issued_at')::timestamptz,(a->>'expires_at')::timestamptz,repeat('b',64),clock_timestamp());
 if result<>'CONFLICT' then raise exception 'changed policy context accepted'; end if;
 result:=npt_privy_personal.consume(a->>'id',p,s,ctx,a->>'nonce',(a->>'issued_at')::timestamptz,(a->>'expires_at')::timestamptz,repeat('b',64),clock_timestamp());
 if result<>'BOUND' then raise exception 'binding failed: %',result; end if;
 result:=npt_privy_personal.consume(a->>'id',p,s,ctx,a->>'nonce',(a->>'issued_at')::timestamptz,(a->>'expires_at')::timestamptz,repeat('b',64),clock_timestamp());
 if result<>'CONSUMED' then raise exception 'replay accepted'; end if;
 select id into bid from npt_privy_personal.bindings where challenge_id=a->>'id';
 if (select count(*) from npt_privy_personal.inspect(p,s,bid))<>1 or
    (select count(*) from npt_privy_personal.inspect(p2,s2,bid))<>0 or
    exists(select 1 from npt_privy_personal.inspect(p,s,bid) where financial_authority) then raise exception 'inspection contract failed'; end if;
 b:=npt_privy_personal.issue(repeat('b',48),p2,s2,ctx,repeat('b',64),clock_timestamp());
 result:=npt_privy_personal.consume(b->>'id',p2,s2,ctx,b->>'nonce',(b->>'issued_at')::timestamptz,(b->>'expires_at')::timestamptz,repeat('c',64),clock_timestamp());
 if result<>'CONFLICT' then raise exception 'duplicate provider wallet accepted'; end if;
 result:=npt_privy_personal.consume(b->>'id',p2,s2,ctx,b->>'nonce',(b->>'issued_at')::timestamptz,(b->>'expires_at')::timestamptz,repeat('c',64),clock_timestamp());
 if result<>'CONSUMED' then raise exception 'conflict did not consume challenge'; end if;
 if npt_privy_personal.revoke_binding(p2,s2,bid) then raise exception 'foreign revocation succeeded'; end if;
 if not npt_privy_personal.revoke_binding(p,s,bid) then raise exception 'revocation failed'; end if;
 if (select count(*) from npt_privy_personal.inspect(p,s,bid))<>0 then raise exception 'revoked binding visible'; end if;
 if (select count(*) from npt_privy_personal.events)<>5 then raise exception 'expected 5 lifecycle events'; end if;
end $$;
reset role;
-- A pre-existing expired sample and revocation of the subject must not be accepted.
insert into npt_privy_personal.challenges(id,principal_id,subject_id,context,nonce,issued_at,expires_at)
 select repeat('e',48),principal_id,subject_id,context,nonce,statement_timestamp()-interval '6 minutes',
 statement_timestamp()-interval '1 minute' from npt_privy_personal.challenges where id=repeat('a',48);
set local role service_role;
do $$
declare a npt_privy_personal.challenges%rowtype;
begin
 select * into a from npt_privy_personal.challenges where id=repeat('e',48);
 if npt_privy_personal.consume(a.id,a.principal_id,a.subject_id,a.context,a.nonce,a.issued_at,a.expires_at,repeat('b',64),clock_timestamp())<>'EXPIRED' then
  raise exception 'expired challenge accepted';
 end if;
end $$;
reset role;
update public.identity_provider_subjects set status='REVOKED',revoked_at=clock_timestamp()
 where provider_subject='a7502000-0000-4000-8000-000000000011';
set local role service_role;
do $$
declare a npt_privy_personal.challenges%rowtype;
begin
 select * into a from npt_privy_personal.challenges where id=repeat('e',48);
 if npt_privy_personal.consume(a.id,a.principal_id,a.subject_id,a.context,a.nonce,a.issued_at,a.expires_at,repeat('b',64),clock_timestamp())<>'INACTIVE' then
  raise exception 'revoked identity accepted';
 end if;
end $$;
reset role;

