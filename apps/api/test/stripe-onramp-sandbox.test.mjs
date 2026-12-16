import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createSandboxOnrampSession } from '../dist/stripe-onramp-sandbox.js';
const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const intent = '33333333-3333-4333-8333-333333333333';
const route = '44444444-4444-4444-8444-444444444444';
const addr = '0x' + '12'.repeat(20);
test('local forward migration, ownership, idempotency and browser denial', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
      create table auth.users(id uuid primary key);
      create table public.funding_intents(id uuid primary key,owner_id uuid,environment text,asset text,network text,rail text,state text);
      create table public.deposit_routes(id uuid primary key,owner_id uuid,funding_intent_id uuid,environment text,asset text,network text,deposit_address text,status text,memo_or_tag text);
      insert into auth.users values ('${owner}'),('${other}');
      insert into funding_intents values ('${intent}','${owner}','test','USDC','BASE','USDC_BASE','authorized');
      insert into deposit_routes values ('${route}','${owner}','${intent}','test','USDC','BASE','${addr}','active',null);`);
    await db.exec(await readFile(new URL('../../../supabase/migrations/20261216130000_sandbox_stripe_onramp_sessions.sql', import.meta.url),'utf8'));
    const reserve = (o,a) => db.query('select public.reserve_stripe_onramp_sandbox($1,$2,$3)', [o,intent,a]);
    const bind = (o,s) => db.query('select public.bind_stripe_onramp_sandbox($1,$2,$3)', [o,intent,s]);
    await assert.rejects(reserve(other,addr));
    await assert.rejects(reserve(owner,'0x'+'34'.repeat(20)));
    await reserve(owner,addr); await reserve(owner,addr);
    await assert.rejects(bind(other,'cos_bad'));
    await bind(owner,'cos_one'); await bind(owner,'cos_one');
    await assert.rejects(bind(owner,'cos_two'));
    await db.exec("update deposit_routes set status='revoked'");
    await assert.rejects(bind(owner,'cos_one'));
    await db.exec('set role authenticated');
    await assert.rejects(db.query('select * from public.stripe_onramp_sandbox_sessions'));
    await assert.rejects(reserve(owner,addr));
    await db.exec('reset role');
    assert.equal((await db.query('select count(*)::int as n from stripe_onramp_sandbox_sessions')).rows[0].n,1);
  } finally { await db.close(); }
});
function fixture(changes={}) {
  const calls = [];
  const result = { id:'cos_test', livemode:false,status:'initialized',client_secret:'cos_test_secret_fixture',transaction_details:{destination_currency:'usdc',destination_network:'base',wallet_addresses:{base:addr},lock_wallet_address:true} };
  const deps = {
    sandboxApproved:true,stripeTestKey:'sk_test_fixture',
    repository:{getFundingIntent:async()=>({ownerId:owner,id:intent,environment:'TEST',asset:'USDC',network:'BASE',rail:'USDC_BASE',state:'AUTHORIZED'}),getDepositRoute:async()=>({ownerId:owner,fundingIntentId:intent,asset:'USDC',network:'BASE',status:'active',memoOrTag:null,depositAddress:addr})},
    store:{reserve:async()=>{calls.push('reserve');return {stripe_session_id:null,created_at:new Date().toISOString()};},bind:async()=>{calls.push('bind');return {stripe_session_id:'cos_test'};}},
    request:async(url,options)=>{calls.push('provider');assert.equal(url,'https://api.stripe.com/v1/crypto/onramp_sessions');assert.equal(options.body.get('wallet_addresses[base]'),addr);assert.equal(options.body.get('lock_wallet_address'),'true');return new Response(JSON.stringify({...result,...changes}));}
  };
  return {deps,calls};
}
test('session secret only released after durable binding; mode, consent and wallet enforced', async()=>{
  const input={ownerId:owner,fundingIntentId:intent,consented:true};
  const {deps,calls}=fixture();
  assert.equal((await createSandboxOnrampSession(deps,input)).clientSecret,'cos_test_secret_fixture');
  assert.deepEqual(calls,['reserve','provider','bind']);
  const denied=fixture(); await assert.rejects(createSandboxOnrampSession({...denied.deps,stripeTestKey:'sk_live_fixture'},input)); assert.deepEqual(denied.calls,[]);
  await assert.rejects(createSandboxOnrampSession(denied.deps,{...input,consented:false})); assert.deepEqual(denied.calls,[]);
  const mismatch=fixture({livemode:true}); await assert.rejects(createSandboxOnrampSession(mismatch.deps,input)); assert.deepEqual(mismatch.calls,['reserve','provider']);
});
