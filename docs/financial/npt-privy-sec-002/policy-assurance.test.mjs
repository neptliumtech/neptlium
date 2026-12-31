import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectPersonal,policyDigest,digest} from './policy-assurance.mjs';
import {createPersonalOwnership,createPersonalStore,challengeMessage} from './ownership.mjs';
const now=()=>Date.parse('2026-12-31T12:00:00.000Z');
const principal={id:'11111111-1111-4111-8111-111111111111',provider:'SUPABASE_AUTH',providerSubject:'22222222-2222-4222-8222-222222222222',assuranceLevel:'aal2'};
const addr='0x'+'1'.repeat(40);
const policy={id:'policy_1',name:'Reviewed fixture',chain_type:'ethereum',version:'1.0',owner_id:null,created_at:123,
  rules:[{id:'rule_1',name:'Fixture deny',method:'eth_sendTransaction',conditions:[],action:'DENY'}]};
const config={domain:'personal',environment:'development',appId:'fixture_app',readOnlySecret:'synthetic-only'};
const approved={domain:'personal',environment:'development',chain_id:84532,app_id:config.appId,principal_id:principal.id,
  supabase_subject:principal.providerSubject,privy_user_id:'did:privy:fixture',wallet_id:'wallet_1',owner_quorum_id:'quorum_1',
  address:addr,approved_at:'2026-12-31T11:00:00.000Z',expires_at:'2026-12-31T13:00:00.000Z',
  policy_digests:{policy_1:policyDigest(policy)}};
const wallet={id:'wallet_1',owner_id:'quorum_1',address:addr,chain_type:'ethereum',archived_at:null,exported_at:null,
  imported_at:null,parent_wallet_id:null,additional_signers:[],policy_ids:['policy_1']};
const quorum={id:'quorum_1',authorization_threshold:1,user_ids:['did:privy:fixture'],authorization_keys:[]};
const user={id:'did:privy:fixture',is_guest:false,linked_accounts:[{type:'custom_auth',custom_user_id:principal.providerSubject},
  {type:'email',address:'private-fixture@example.invalid'}]};
const fixture=(overrides={},calls=[])=>async(url,init)=>{
  calls.push(url); assert.equal(init.method,'GET');assert.equal(init.redirect,'error');
  assert.equal(init.headers['privy-app-id'],config.appId);assert.match(url,/^https:\/\/api\.privy\.io\/v1\//);
  const resource=url.split('/')[4];const values={wallets:wallet,key_quorums:quorum,policies:policy,users:user};
  const data=overrides[resource]??values[resource];return new Response(JSON.stringify(data),{status:200});
};
const inspect=(opts={})=>inspectPersonal({config,approved,principal,request:fixture(),now,...opts});
test('matching fresh evidence is scoped and excludes PII and financial authority',async()=>{
  const calls=[];const result=await inspect({request:fixture({},calls)});assert.equal(result.identity_link_verified,true);
  assert.equal(result.financial_authority,false);assert.equal(result.signing_authorized,false);assert.equal(result.funding_authorized,false);
  assert.equal(result.context.chain_id,84532);assert.equal(calls.length,7);
  assert.ok(!JSON.stringify(result).includes('private-fixture'));assert.ok(!JSON.stringify(result).includes(config.readOnlySecret));
});
test('canonical policy digest is stable across property order and changes on action',()=>{
  assert.equal(policyDigest({...policy,rules:policy.rules}),policyDigest(policy));
  assert.notEqual(policyDigest({...policy,rules:[{...policy.rules[0],action:'ALLOW'}]}),policyDigest(policy));
  assert.throws(()=>policyDigest({...policy,rules:[{...policy.rules[0],conditions:[{field_source:'condition_set',field:'to',operator:'eq',value:'x'}]}]}));
});
for(const [label,patch] of [
  ['production',{config:{...config,environment:'production'}}],
  ['business',{approved:{...approved,domain:'business'}}],
  ['foreign principal',{principal:{...principal,id:'33333333-3333-4333-8333-333333333333'}}],
  ['MFA missing',{principal:{...principal,assuranceLevel:'aal1'}}],
  ['expired approval',{approved:{...approved,expires_at:'2026-12-31T11:59:00.000Z'}}],
  ['invalid wallet ID',{approved:{...approved,wallet_id:'../private'}}],
  ['empty approvals',{approved:{...approved,policy_digests:{}}}],
]) test('reject '+label+' before provider request',async()=>{
  const calls=[];await assert.rejects(inspect({...patch,request:fixture({},calls)}));assert.equal(calls.length,0);
});
for(const [label,overrides] of [
 ['wrong identity',{users:{...user,linked_accounts:[{type:'custom_auth',custom_user_id:'other'}]}}],
 ['delegation',{wallets:{...wallet,additional_signers:[{}]}}],
 ['owner mismatch',{wallets:{...wallet,owner_id:'other'}}],
 ['quorum threshold',{key_quorums:{...quorum,authorization_threshold:2}}],
 ['external key',{key_quorums:{...quorum,authorization_keys:[{}]}}],
 ['policy ID drift',{wallets:{...wallet,policy_ids:['other']}}],
 ['policy content drift',{policies:{...policy,rules:[{...policy.rules[0],action:'ALLOW'}]}}],
 ['wrong policy object',{policies:{...policy,id:'other'}}],
]) test('reject '+label,async()=>assert.rejects(inspect({request:fixture(overrides)})));
test('re-read rejects drift and sanitizes provider failures',async()=>{
  let n=0;const base=fixture();
  await assert.rejects(inspect({request:async(u,i)=>u.includes('/wallets/')&&++n===2?new Response(JSON.stringify({...wallet,owner_id:'other'})):base(u,i)}));
  await assert.rejects(inspect({request:async()=>{throw new Error('SECRET_SENTINEL')}}),e=>!e.message.includes('SECRET_SENTINEL'));
  await assert.rejects(inspect({request:async()=>new Response('x'.repeat(262145))}));
});
test('challenge binds all approved context; replay and foreign actor fail closed',async()=>{
  let saved;let commits=0;const store={
    issue:async(id,p,s,context,nonce)=>saved={id,principal_id:p,subject_id:s,context,nonce,
      issued_at:new Date(now()).toISOString(),expires_at:new Date(now()+300000).toISOString(),consumed_at:null},
    find:async()=>saved,consume:async()=>{commits++;saved.consumed_at=new Date(now()).toISOString();return 'BOUND';}
  };
  const svc=createPersonalOwnership({store,config,resolveApproval:async()=>approved,request:fixture(),now,
    recoverMessageAddress:async({message})=>{assert.equal(message,challengeMessage(saved));return addr;}});
  const c=await svc.issue(principal);const sig='0x'+'a'.repeat(130);
  assert.match(c.message,/NOT a payment/);assert.ok(c.message.includes(digest(saved.context)));
  await assert.rejects(svc.confirm({...principal,providerSubject:'33333333-3333-4333-8333-333333333333'},c.challenge_id,sig));
  assert.equal((await svc.confirm(principal,c.challenge_id,sig)).financial_authority,false);
  await assert.rejects(svc.confirm(principal,c.challenge_id,sig));assert.equal(commits,1);
});
test('database adapter uses serializable fixed parameterized SQL and releases on failure',async()=>{
  const queries=[];let releases=0;
  const store=createPersonalStore(async()=>({query:async(sql,params)=>{queries.push({sql,params});
    if(sql.includes('.consume('))throw new Error('secret database error');return {rows:[]};},release:()=>releases++}));
  await assert.rejects(store.consume({id:'fixture'},'proof','time'),e=>!e.message.includes('secret'));
  assert.equal(queries[0].sql,'BEGIN ISOLATION LEVEL SERIALIZABLE');
  assert.equal(queries[1].params[0],'fixture');assert.equal(queries[2].sql,'ROLLBACK');assert.equal(releases,1);
});
