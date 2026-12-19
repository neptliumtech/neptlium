import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { publicMembershipCatalog, createSandboxMembershipCheckout } from '../dist/membership-billing.js';
import { buildApp } from '../dist/app.js';
import { loadConfig } from '../dist/config.js';
import { stripeIngressDisposition } from '../dist/stripe-webhook.js';

const owner='11111111-1111-4111-8111-111111111111';
const another='22222222-2222-4222-8222-222222222222';
test('catalog API reads canonical prices; account membership requires authenticated owner', async()=>{
  const app=await buildApp({config:loadConfig({NODE_ENV:'test'}),authenticate:async t=>t==='valid'?{id:owner}:null});
  const plans=await app.inject({method:'GET',url:'/v1/billing/plans'});
  assert.equal(plans.statusCode,200);
  assert.equal(plans.json().version,publicMembershipCatalog.version);
  assert.deepEqual(plans.json().plans.map(p=>[p.monthlyPriceMinor,p.annualPriceMinor]),[[0,0],[900,9000],[1900,19000],[null,null]]);
  assert.ok(plans.json().plans.every(p=>!p.purchaseEnabled));
  const unauth=await app.inject({method:'GET',url:'/v1/billing/membership'});
  assert.equal(unauth.statusCode,401);
  const auth=await app.inject({method:'GET',url:'/v1/billing/membership',headers:{authorization:'Bearer valid'}});
  assert.equal(auth.statusCode,200); assert.equal(auth.json().state,'NOT_CONFIGURED');
});
test('versioned sandbox Pro event cannot invoke legacy subscription writer',()=>{
  const event={id:'evt_test',type:'checkout.session.completed',environment:'test',payload:{id:'evt_test',created:1,livemode:false,data:{object:{mode:'subscription',payment_status:'paid',metadata:{catalog_version:'NXN-COM-002',plan:'pro',user_id:owner}}}}};
  assert.deepEqual(stripeIngressDisposition(event),{action:'ignored',reason:'versioned_membership_reconciliation_not_enabled'});
  assert.throws(()=>stripeIngressDisposition({...event,environment:'live',payload:{...event.payload,livemode:true}}));
});
function setup(changes={}) {
  const calls=[];
  const deps={approved:true,stripeTestKey:'sk_test_fixture',priceIds:{plus:{month:'price_plus',year:'price_annual'},pro:{month:'price_pro',year:'price_proannual'}},
    store:{reserve:async()=>{calls.push('reserve');return {customer:'cus_test',stripe_session_id:null,created_at:new Date().toISOString()};},bind:async()=>{calls.push('bind');return 'cs_test_one';}},
    request:async(url,opts)=>{
      if(url.endsWith('/prices/price_plus')){calls.push('price');return new Response(JSON.stringify({id:'price_plus',livemode:false,active:true,currency:'usd',type:'recurring',billing_scheme:'per_unit',unit_amount:900,recurring:{interval:'month',interval_count:1,usage_type:'licensed'},...changes}));}
      calls.push('checkout'); assert.equal(opts.body.get('line_items[0][price]'),'price_plus');assert.equal(opts.body.get('metadata[plan]'),null);
      return new Response(JSON.stringify({id:'cs_test_one',livemode:false,customer:'cus_test',mode:'subscription',status:'open',metadata:{catalog_version:'NXN-COM-002',plan_id:'plus'},url:'https://checkout.stripe.com/c/pay/cs_test_one'}));
    }};
  return {deps,calls};
}
test('sandbox verifies canonical amount and customer binding before releasing checkout; live and invalid prices rejected',async()=>{
  const input={ownerId:owner,plan:'plus',interval:'month',consented:true};
  const good=setup();assert.equal((await createSandboxMembershipCheckout(good.deps,input)).sessionId,'cs_test_one');
  assert.deepEqual(good.calls,['price','reserve','checkout','bind']);
  const mismatch=setup({unit_amount:999});await assert.rejects(createSandboxMembershipCheckout(mismatch.deps,input));assert.deepEqual(mismatch.calls,['price']);
  const disabled=setup();await assert.rejects(createSandboxMembershipCheckout({...disabled.deps,stripeTestKey:'sk_live_fixture'},input));assert.deepEqual(disabled.calls,[]);
});
test('local forward SQL: one reservation per customer, browser privileges denied, conflicting plan and session rejected',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated; create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${owner}'),('${another}');`);
    await db.exec(await readFile(new URL('../../../supabase/migrations/20261216120000_nxn_com_002_sandbox_billing.sql',import.meta.url),'utf8'));
    await db.exec(`insert into nxn_com_002_sandbox_customers(owner_id,stripe_customer_id) values ('${owner}','cus_test');`);
    const reserve=(o,p='plus')=>db.query('select public.reserve_nxn_com_002_sandbox_checkout($1,$2,$3,$4) as r',[o,p,'month','price_plus']);
    const bind=(o,s)=>db.query('select public.bind_nxn_com_002_sandbox_checkout($1,$2)',[o,s]);
    await assert.rejects(reserve(another));
    assert.equal((await reserve(owner)).rows[0].r.customer,'cus_test');
    await reserve(owner);await assert.rejects(reserve(owner,'pro'));
    await assert.rejects(bind(another,'cs_test_one'));await bind(owner,'cs_test_one');await bind(owner,'cs_test_one');await assert.rejects(bind(owner,'cs_test_two'));
    await db.exec('set role authenticated');await assert.rejects(reserve(owner));await assert.rejects(db.query('select * from nxn_com_002_sandbox_checkout'));await db.exec('reset role');
    assert.equal((await db.query('select count(*)::int as n from nxn_com_002_sandbox_checkout')).rows[0].n,1);
  } finally { await db.close(); }
});
