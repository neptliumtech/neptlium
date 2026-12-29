-- Review only. No grants, API exposure or financial execution.
begin;
create schema if not exists treasury_internal;
revoke all on schema treasury_internal from public, anon, authenticated, service_role;
create function treasury_internal.require_member(p_org uuid,p_actor uuid,p_role text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.treasury_organization_members
    where organization_id=p_org and user_id=p_actor and active and role=p_role for share;
  if not found then raise exception 'organization authority denied' using errcode='42501'; end if;
end;
$$;
create function treasury_internal.decide_request(p_org uuid,p_actor uuid,p_request uuid,p_decision text)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_maker uuid;
begin
  perform treasury_internal.require_member(p_org,p_actor,'checker');
  select maker_id into strict v_maker from public.treasury_organization_requests
    where organization_id=p_org and id=p_request for update;
  if v_maker=p_actor then raise exception 'self approval denied' using errcode='42501'; end if;
  insert into public.treasury_organization_decisions(organization_id,request_id,maker_id,checker_id,decision)
    values(p_org,p_request,v_maker,p_actor,p_decision);
end;
$$;
revoke all on all functions in schema treasury_internal from public, anon, authenticated, service_role;
commit;
