import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createCommands} from "./api/commands.js";
import worker from "./worker/index.js";
import {createHash} from "node:crypto";
const sha=x=>createHash("sha256").update(x).digest("hex");
const reviewedPolicy=readFileSync("policy.json");
const reviewedDigest=sha(reviewedPolicy);
function setup(){
 const db=new DatabaseSync(":memory:");
 db.exec(readFileSync("drizzle/0001_assurance.sql","utf8"));
 db.exec(readFileSync("drizzle/0002_review_fixture.sql","utf8"));
 const env={DB:{prepare(q){return {bind(...args){const s=db.prepare(q);return {first:()=>s.get(...args)??null,run:()=>({meta:s.run(...args)})}}}}}};
 env.PRODUCTION_APP_SHA256=sha("fixture_app");
 env.AUTHORITY={
   async authorize(proof,tool){
     if(!["Bearer simulated-A","Bearer simulated-B"].includes(proof)) return null;
     return {environment:"production",app:sha("fixture_app"),tool,authorization:"fixture_handle",
       subject:sha(proof),tenant:"fixture_tenant",release:sha("reviewed"),member:true,releaseVerified:true,policyId:"bound_policy",policyTenant:"fixture_tenant"};
   },
   async confirmSubmission(handle,hold,command){
     return handle==="fixture_handle" && hold==="fixture_hold" && command.signature.length===88;
   },
   async reservePolicyCreation(handle,command){
     assert.equal(typeof command.issued,"number");
     assert.equal(command.signature.length,88);
     assert.equal(handle,"fixture_handle");
     return {...command,reservation:"fixture_hold",exclusive:true,reviewerAuthorized:true,
       policyReadback:true,emptyInventory:true};
   }
 };
 const transport={NEPTLIUM_API:createCommands(env)};
 const rpc=async(method,params,user="A",id=1)=>{
   const response=await worker.fetch(new Request("https://example.test/mcp",{method:"POST",headers:{"content-type":"application/json","oai-authenticated-user-id":"A",authorization:"Bearer simulated-"+user},body:JSON.stringify({jsonrpc:"2.0",method,params,id})}),transport);
   return response.json();
 };
 const invoke=async(name,user)=>JSON.parse((await rpc("tools/call",{name},user)).result.content[0].text);
 return {env,rpc,invoke,db};
}
async function fixture(operation="privy.policy.create",age=0){
 const ctx=setup(),{env,invoke}=ctx;
 const {operatorCode,policyDigest}=await invoke("assurance_status");
 assert.equal(policyDigest,reviewedDigest);
 const kp=await crypto.subtle.generateKey("Ed25519",true,["sign","verify"]);
 const app="fixture_app",reviewer="other_reviewer",request=crypto.randomUUID(),issued=Math.floor(Date.now()/1000)-age,expires=issued+300;
 const msg=JSON.stringify(["NPT-PRIVY-MCP-006","production",operation,sha(app),"fixture_tenant",sha("reviewed"),operation.endsWith(".unattached")?null:"bound_policy",operatorCode,reviewer,request,reviewedDigest,issued,expires]);
 const signature=Buffer.from(await crypto.subtle.sign("Ed25519",kp.privateKey,Buffer.from(msg))).toString("base64");
 Object.assign(env,{PRIVY_PROD_APP_ID:app,PRODUCTION_APP_SHA256:sha(app),PRIVY_PROD_POLICY_ID:"bound_policy",PRIVY_PROD_WRITE_SECRET:"write-only",PRIVY_PROD_READ_SECRET:"test-only",OPERATOR_CODE:operatorCode,PROVIDER_MODE:"production",REVIEWER_CODE:reviewer,REVIEWER_PUBLIC_KEY:Buffer.from(await crypto.subtle.exportKey("raw",kp.publicKey)).toString("base64"),PRODUCTION_PROBE_APPROVAL:JSON.stringify({reviewer,request,issued,expires,signature}),PRODUCTION_PROBE_ENABLED:"yes"});
 return ctx;
}
function responsePolicy(id,body){
 const p=JSON.parse(body);
 p.rules[0].id="fixture_rule";
 return {id,...p,owner_id:null,created_at:1781111000000};
}
function baseline(url,o){
 if(url==="https://api.privy.io/v1/policies/bound_policy"){
   assert.equal(o.method,"GET");
   assert.equal(o.headers.authorization,"Basic "+btoa("fixture_app:test-only"));
   return Response.json({id:"bound_policy",chain_type:"ethereum",version:"1.0",rules:[]});
 }
}
const post="privy_create_probe",read="privy_read_policy";
test("discovery, strict inputs, missing identity and no credentials",async()=>{
 const {rpc,invoke}=setup();
 assert.equal((await rpc("server/discover")).result.supportedVersions[0],"2026-07-28");
 for(const protocolVersion of (await rpc("server/discover")).result.supportedVersions)
   assert.equal((await rpc("initialize",{protocolVersion})).result.protocolVersion,protocolVersion);
 assert.equal((await rpc("tools/list")).result.tools.length,5);
 assert.equal((await rpc("tools/call",{name:read,arguments:{url:"override"}})).error.code,-32602);
 assert.equal((await rpc("tools/call",{name:"sign"})).error.code,-32602);
 assert.equal((await invoke(read,"")).error,"identity_required");
 assert.equal((await invoke(post)).error,"production_access_locked");
});
test("private receipt readable only by originating operator",async()=>{
 const {invoke}=setup();
 const proof=await invoke("assurance_self_test");
 assert.ok(proof.receipt);
 assert.equal((await invoke("assurance_status")).local.receipt,proof.receipt);
 assert.equal((await invoke("assurance_status","B")).local,null);
});
test("no write for unapproved actor, wrong app, preview, or changed grant",async t=>{
 const {env,invoke}=await fixture();
 const f=t.mock.method(globalThis,"fetch",()=>{throw Error()});
 assert.ok((await invoke(post,"other")).error);
 for(const [k,v] of Object.entries({PRODUCTION_APP_SHA256:"other_app",PROVIDER_MODE:"preview",PRODUCTION_PROBE_ENABLED:"no",PRODUCTION_PROBE_APPROVAL:"",REVIEWER_CODE:env.OPERATOR_CODE,REVIEWER_PUBLIC_KEY:"invalid"})){
   const orig=env[k]; env[k]=v;assert.ok((await invoke(post)).error);env[k]=orig;
 }
 env.PRODUCTION_PROBE_APPROVAL=env.PRODUCTION_PROBE_APPROVAL.replace(JSON.parse(env.PRODUCTION_PROBE_APPROVAL).request,crypto.randomUUID());
 assert.equal((await invoke(post)).error,"independent_approval_required");
 assert.equal(f.mock.callCount(),0);
});
test("one concurrent claim, fixed POST, GET verification and no credentials in result",async t=>{
 const {invoke}=await fixture();let p;const methods=[];
 t.mock.method(globalThis,"fetch",async(url,o)=>{
   const first=baseline(url,o);
   if(first) return first;
   assert.equal(o.headers.authorization,"Basic "+btoa("fixture_app:"+(o.method==="POST"?"write-only":"test-only")));
   methods.push(o.method);
   assert.equal(o.redirect,"error");
   assert.equal(url,"https://api.privy.io/v1/policies"+(o.method==="POST"?"":"/test_policy"));
   if(o.method==="POST")p=responsePolicy("test_policy",o.body);
   return Response.json(p);
 });
 const results=await Promise.all([invoke(post),invoke(post)]);
 assert.equal(results.filter(r=>r.write==="verified").length,1);
 assert.equal((await invoke(read)).read,"envelope_only");
 assert.deepEqual(methods,["POST","GET"]);
 assert.ok(!JSON.stringify(results).includes("test-only"));
});
for(const mode of ["network","bad_id","rule_drift","denied"])test(mode+" remains uncertain without retry",async t=>{
 const {invoke}=await fixture();
 let p;
 const f=t.mock.method(globalThis,"fetch",async(url,o)=>{
   const first=baseline(url,o);if(first)return first;
   if(mode==="network")throw Error("test-only");
   if(mode==="denied")return Response.json({message:"test-only"},{status:403});
   if(o.body)p=responsePolicy("test_policy",o.body);
   else if(mode==="bad_id")p.id="different_policy";else p.rules[0].action="ALLOW";
   return Response.json(p);
 });
 assert.equal((await invoke(post)).error,"uncertain_reconcile_manually");
 assert.equal((await invoke(post)).error,"already_claimed_do_not_retry");
 assert.equal((await invoke("assurance_status")).probe,"uncertain");
 assert.equal(f.mock.calls.filter(x=>x.arguments[1].method==="POST").length,1);
});
test("missing read access stops the operation before any provider write",async t=>{
 const {invoke,db}=await fixture();
 const f=t.mock.method(globalThis,"fetch",async()=>Response.json({},{status:401}));
 assert.ok((await invoke(post)).error);
 assert.deepEqual(f.mock.calls.map(x=>x.arguments[1].method),["GET"]);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM journal").get().n,0);
});
test("legacy settings and shared credentials cannot unlock production",async t=>{
 const {env,invoke}=await fixture();
 const f=t.mock.method(globalThis,"fetch",()=>{throw Error()});
 env.PRIVY_PROD_WRITE_SECRET=env.PRIVY_PROD_READ_SECRET;
 assert.equal((await invoke(post)).error,"writes_disabled");
 env.PROVIDER_MODE="development";
 assert.equal((await invoke(read)).error,"production_access_locked");
 assert.equal((await invoke("assurance_status")).productionWrite,"locked");
 assert.equal(f.mock.callCount(),0);
});
test("read check alone never grants policy access or writes and discards the body",async t=>{
 const {invoke,env}=await fixture();
 env.READ_CHECK_OPERATOR=env.OPERATOR_CODE;
 delete env.OPERATOR_CODE;
 delete env.PRIVY_PROD_POLICY_ID;
 let cancelled=false;
 const f=t.mock.method(globalThis,"fetch",async(url,o)=>{
   assert.equal(url,"https://api.privy.io/v1/wallets?limit=1");
   assert.equal(o.method,"GET");
   assert.equal(o.redirect,"error");
   assert.equal(o.headers.authorization,"Basic "+btoa("fixture_app:test-only"));
   return new Response(new ReadableStream({cancel(){cancelled=true}}),{headers:{"content-type":"application/json"}});
 });
 assert.equal((await invoke("privy_verify_read")).read,"verified");
 assert.ok(cancelled);
 for(const name of [read,post]) assert.equal((await invoke(name)).error,"production_access_locked");
 assert.ok((await invoke("privy_verify_read","other")).error);
 env.PRODUCTION_APP_SHA256="bad";
 assert.ok((await invoke("privy_verify_read")).error);
 assert.equal(f.mock.callCount(),1);
});
test("authentication failures, redirects and unexpected content never prove read access",async t=>{
 const {invoke,env}=await fixture();
 env.READ_CHECK_OPERATOR=env.OPERATOR_CODE;
 for(const status of [401,403,302,429,500,200]){
   const f=t.mock.method(globalThis,"fetch",async()=>new Response("private",{status}));
   const r=await invoke("privy_verify_read");
   assert.ok(r.error);
   assert.ok(!JSON.stringify(r).includes("private"));
   f.mock.restore();
 }
});
const initial="privy.policy.create.first.unattached";
async function emptyFixture(operation=initial,age=0){
 const x=await fixture(operation,age);
 delete x.env.PRIVY_PROD_POLICY_ID;
 x.env.READ_CHECK_OPERATOR=x.env.OPERATOR_CODE;
 x.env.FIRST_POLICY_MODE="confirmed-empty";
 return x;
}
test("first policy needs distinct approval, current read operator and unambiguous scope",async t=>{
 const f=t.mock.method(globalThis,"fetch",()=>{throw Error()});
 for(const changes of [{FIRST_POLICY_MODE:undefined},{PRIVY_PROD_POLICY_ID:"bound_policy"},
   {PRIVY_PROD_POLICY_ID:""},{READ_CHECK_OPERATOR:"other"},{OPERATOR_CODE:"other"},
   {PRODUCTION_PROBE_ENABLED:undefined},{PRIVY_PROD_WRITE_SECRET:undefined},
   {REVIEWER_CODE:undefined},{PRODUCTION_PROBE_APPROVAL:undefined}]){
   const {env,invoke}=await emptyFixture();
   Object.assign(env,changes);
   assert.ok((await invoke(post)).error);
 }
 for(const x of [await emptyFixture("privy.policy.create"),await emptyFixture(initial,600),
   await fixture(initial)]) assert.equal((await x.invoke(post)).error,"independent_approval_required");
 assert.equal(f.mock.callCount(),0);
});
test("first-policy read failure prevents claim and write",async t=>{
 const {invoke,db}=await emptyFixture();
 const f=t.mock.method(globalThis,"fetch",async()=>Response.json({},{status:403}));
 assert.equal((await invoke(post)).error,"read_denied");
 assert.deepEqual(f.mock.calls.map(x=>x.arguments[1].method),["GET"]);
 assert.equal(db.prepare("select count(*) n from journal").get().n,0);
});
for(const mode of ["ok","lost_response","readback_mismatch"])test("first-policy journal and replay "+mode,async t=>{
 const {invoke,db}=await emptyFixture();
 let p,writes=0,reads=0;
 t.mock.method(globalThis,"fetch",async(url,o)=>{
   assert.equal(o.redirect,"error");
   assert.equal(o.headers.authorization,"Basic "+btoa("fixture_app:"+(o.method==="POST"?"write-only":"test-only")));
   if(url==="https://api.privy.io/v1/wallets?limit=1"){
     assert.equal(o.method,"GET");
     return Response.json({data:[]});
   }
   if(o.method==="POST"){
     assert.equal(url,"https://api.privy.io/v1/policies");
     assert.equal(db.prepare("select outcome from journal").get().outcome,"claimed");
     writes++;
     if(mode==="lost_response")throw Error();
     p=responsePolicy("policy_fixture",o.body);
     assert.equal(p.rules[0].action,"DENY");
     return Response.json(p);
   }
   reads++;
   assert.equal(url,"https://api.privy.io/v1/policies/policy_fixture");
   if(mode==="readback_mismatch")p.rules[0].action="ALLOW";
   return Response.json(p);
 });
 const results=await Promise.all([invoke(post),invoke(post)]);
 assert.equal(results.filter(r=>r.write==="verified").length,mode==="ok"?1:0);
 assert.equal((await invoke(post)).error,"already_claimed_do_not_retry");
 assert.equal(writes,1);
 assert.equal(reads,mode==="lost_response"?0:1);
 const row=db.prepare("select * from journal").get();
 assert.equal(row.outcome,mode==="ok"?"verified":"uncertain");
 assert.equal(row.digest,(await invoke("assurance_status")).policyDigest);
 assert.ok(row.finished);
});
test("a direct caller header is insufficient, even for receipts",async()=>{
 const {env,invoke}=await fixture();
 const original=env.AUTHORITY.authorize;
 for(const override of [{member:false},{releaseVerified:false},{app:sha("other")},{tool:"wrong"}]){
   env.AUTHORITY.authorize=async(...args)=>({...await original(...args),...override});
   assert.equal((await invoke("assurance_self_test")).error,"identity_required");
 }
 delete env.AUTHORITY;
 assert.equal((await invoke(post)).error,"identity_required");
});
test("identity, tenant and release are part of approval",async t=>{
 const f=t.mock.method(globalThis,"fetch",()=>{throw Error()});
 for(const change of [{tenant:"other_tenant"},{release:sha("other")}]) {
   const {env,invoke}=await emptyFixture();
   const original=env.AUTHORITY.authorize;
   env.AUTHORITY.authorize=async(...args)=>({...await original(...args),...change});
   assert.equal((await invoke(post)).error,"independent_approval_required");
 }
 assert.equal(f.mock.callCount(),0);
});
test("a successful wallet read alone never grants first-policy authority",async t=>{
 const f=t.mock.method(globalThis,"fetch",async()=>Response.json({data:[]}));
 for(const change of [{exclusive:false},{reviewerAuthorized:false},{policyReadback:false},
   {emptyInventory:false},{app:sha("other")},{reservation:null},{operation:"wrong"}]) {
   const {env,invoke,db}=await emptyFixture();
   const reserve=env.AUTHORITY.reservePolicyCreation;
   env.AUTHORITY.reservePolicyCreation=async(...args)=>({...await reserve(...args),...change});
   assert.equal((await invoke(post)).error,"reconcile_required_do_not_retry");
   assert.equal(db.prepare("select count(*) n from journal").get().n,0);
 }
 assert.ok(f.mock.calls.every(x=>x.arguments[1].method==="GET"));
});
for(const mode of ["ok","extra_rule","extra_policy","owner","different_rule_id"])
 test("first policy response contract "+mode,async t=>{
   const {invoke,db}=await emptyFixture();
   let p;
   t.mock.method(globalThis,"fetch",async(url,o)=>{
     if(url.includes("/wallets?"))return Response.json({data:[]});
     if(o.body)p=responsePolicy("fixture_policy",o.body);
     else {
       if(mode==="extra_rule")p.rules[0].extra=true;
       if(mode==="extra_policy")p.extra=true;
       if(mode==="owner")p.owner_id="some_owner";
       if(mode==="different_rule_id")p.rules[0].id="other_rule";
     }
     return Response.json(p);
   });
   const r=await invoke(post);
   const j=db.prepare("select * from journal").get();
   assert.equal(j.operation,initial);
   assert.equal(j.release,sha("reviewed"));
   assert.equal(j.tenant,"fixture_tenant");
   assert.equal(j.reservation,"fixture_hold");
   if(mode==="ok"){
     assert.equal(r.attachment,"unverified");
     assert.equal((await invoke(read)).error,"no_bound_policy");
   }else assert.equal(r.error,"uncertain_reconcile_manually");
 });
test("receipts separate one identity across two memberships",async()=>{
 const {env,invoke}=setup();
 const auth=env.AUTHORITY.authorize;
 let tenant="tenant_a";
 env.AUTHORITY.authorize=async(...args)=>({...await auth(...args),tenant});
 const a=await invoke("assurance_self_test");
 tenant="tenant_b";
 assert.equal((await invoke("assurance_status")).local,null);
 const b=await invoke("assurance_self_test");
 assert.notEqual(a.receipt,b.receipt);
 assert.equal((await invoke("assurance_status")).local.receipt,b.receipt);
 tenant="tenant_a";
 assert.equal((await invoke("assurance_status")).local.receipt,a.receipt);
});
test("no foreign claim disclosure or second app write across tenants",async t=>{
 const {env,invoke,db}=await emptyFixture();
 const auth=env.AUTHORITY.authorize;
 const f=t.mock.method(globalThis,"fetch",async()=>Response.json({data:[]}));
 env.AUTHORITY.authorize=async(...args)=>({...await auth(...args),tenant:"other_tenant"});
 const before=await invoke(post);
 assert.equal(before.error,"independent_approval_required");
 const subject=(await invoke("assurance_status")).operatorCode;
 db.prepare("INSERT INTO journal(request,app,actor,tenant,reviewer,digest,created,expires,outcome) VALUES(?,?,?,?,?,?,1,2,'verified')")
   .run("previous",env.PRODUCTION_APP_SHA256,subject,"unrelated_tenant","independent",reviewedDigest);
 assert.deepEqual(await invoke(post),before);
 env.AUTHORITY.authorize=auth;
 assert.equal((await invoke("assurance_status")).probe,"not disclosed");
 assert.equal((await invoke(post)).error,"reconcile_required_do_not_retry");
 assert.equal(db.prepare("SELECT COUNT(*) n FROM journal").get().n,1);
 assert.deepEqual(f.mock.calls.map(x=>x.arguments[1].method),["GET"]);
});
test("protocol and delegated proof checks precede dispatch on a wired Worker",async t=>{
 const {env,db}=setup();
 const execute=t.mock.fn(createCommands(env).execute);
 const transport={NEPTLIUM_API:{execute}};
 const send=(version,proof=true)=>worker.fetch(new Request("https://example.test/mcp",{
   method:"POST",headers:{"MCP-Protocol-Version":version,"oai-authenticated-user-id":"A",
     ...(proof?{authorization:"Bearer simulated-A"}:{}),"content-type":"application/json"},
   body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"assurance_self_test"}})
 }),transport);
 for(const version of ["","bad","2025-03-26, 2025-11-25","2099-12-31"])
   assert.equal((await send(version)).status,400);
 const missing=await (await send("2026-07-28",false)).json();
 assert.equal(JSON.parse(missing.result.content[0].text).error,"identity_required");
 assert.equal(execute.mock.callCount(),0);
 assert.equal(db.prepare("select count(*) n from tenant_checks").get().n,0);
 const good=await (await send("2026-07-28")).json();
 assert.equal(JSON.parse(good.result.content[0].text).connector,"verified");
 assert.equal(execute.mock.callCount(),1);
 assert.equal(db.prepare("select count(*) n from tenant_checks").get().n,1);
});
test("approved policy artifact exactly matches outgoing bytes and journal digest",async t=>{
 const {invoke,db}=await emptyFixture();
 const f=t.mock.method(globalThis,"fetch",async(url)=>url.includes("/wallets?")?
   Response.json({data:[]}):Response.json(responsePolicy("fixture_policy",reviewedPolicy.toString())));
 assert.equal((await invoke(post)).write,"verified");
 const writes=f.mock.calls.filter(x=>x.arguments[1].method==="POST");
 assert.equal(writes.length,1);
 assert.deepEqual(Buffer.from(writes[0].arguments[1].body),reviewedPolicy);
 assert.equal(db.prepare("SELECT digest FROM journal").get().digest,reviewedDigest);
});
test("one subject cannot use another tenant's configured policy",async t=>{
 const {env,invoke}=await fixture();
 const f=t.mock.method(globalThis,"fetch",async(url,o)=>baseline(url,o));
 assert.equal((await invoke(read)).read,"envelope_only");
 const authorize=env.AUTHORITY.authorize;
 env.AUTHORITY.authorize=async(...args)=>({...await authorize(...args),tenant:"tenant_b"});
 assert.equal((await invoke(read)).error,"policy_access_denied");
 assert.equal(f.mock.callCount(),1);
});
test("non-string release never reaches storage or provider",async t=>{
 const {env,invoke}=await fixture();
 const authorize=env.AUTHORITY.authorize;
 env.AUTHORITY.authorize=async(...args)=>({...await authorize(...args),release:[sha("reviewed")]});
 const sql=t.mock.method(env.DB,"prepare");
 const f=t.mock.method(globalThis,"fetch",()=>{throw Error()});
 assert.equal((await invoke(post)).error,"identity_required");
 assert.equal(sql.mock.callCount(),0);
 assert.equal(f.mock.callCount(),0);
});
test("reservation must match the complete approval",async t=>{
 const f=t.mock.method(globalThis,"fetch",async()=>Response.json({data:[]}));
 for(const key of ["signature","issued","expires","digest","request","tenant","release","reviewer"]){
   const {env,invoke,db}=await emptyFixture();
   const reserve=env.AUTHORITY.reservePolicyCreation;
   env.AUTHORITY.reservePolicyCreation=async(...args)=>({...await reserve(...args),[key]:null});
   assert.equal((await invoke(post)).error,"reconcile_required_do_not_retry");
   assert.equal(db.prepare("select count(*) n from journal").get().n,0);
 }
 assert.ok(f.mock.calls.every(x=>x.arguments[1].method==="GET"));
});
test("lost exclusive reservation prevents submission after durable claim",async t=>{
 const {env,invoke,db}=await emptyFixture();
 const f=t.mock.method(globalThis,"fetch",async()=>Response.json({data:[]}));
 env.AUTHORITY.confirmSubmission=async()=>false;
 assert.equal((await invoke(post)).error,"uncertain_reconcile_manually");
 assert.equal(db.prepare("select outcome from journal").get().outcome,"uncertain");
 assert.equal((await invoke(post)).error,"already_claimed_do_not_retry");
 assert.deepEqual(f.mock.calls.map(x=>x.arguments[1].method),["GET"]);
});
test("separate API command instances share the app claim",async t=>{
 const {env}=await emptyFixture();
 let p;
 const f=t.mock.method(globalThis,"fetch",async(url,o)=>{
   if(url.includes("/wallets?"))return Response.json({data:[]});
   if(o.body)p=responsePolicy("fixture_policy",o.body);
   return Response.json(p);
 });
 const out=await Promise.all([createCommands(env),createCommands(env)].map(api=>api.execute("Bearer simulated-A",post)));
 assert.equal(out.filter(x=>!x.isError).length,1);
 assert.equal(f.mock.calls.filter(x=>x.arguments[1].method==="POST").length,1);
});
for(const mode of ["missing_rules","unexpected_version","invalid_id"])
 test("malformed create response retains only a valid unverified reference "+mode,async t=>{
   const {invoke,db}=await emptyFixture();
   const f=t.mock.method(globalThis,"fetch",async(url,o)=>{
     if(o.method==="GET") return Response.json({data:[]});
     const p=responsePolicy("unverified_reference",o.body);
     if(mode==="missing_rules")delete p.rules;
     if(mode==="unexpected_version")p.version="2.0";
     if(mode==="invalid_id")p.id="bad/id";
     return Response.json(p);
   });
   const r=await invoke(post);
   assert.deepEqual(r,{error:"uncertain_reconcile_manually"});
   const j=db.prepare("select policy,outcome from journal").get();
   assert.equal(j.outcome,"uncertain");
   assert.equal(j.policy,mode==="invalid_id"?null:"unverified_reference");
   assert.equal((await invoke(post)).error,"already_claimed_do_not_retry");
   assert.deepEqual(f.mock.calls.map(x=>x.arguments[1].method),["GET","POST"]);
 });
for(const mode of ["zero","exception"])test("reservation followed by failed journal claim "+mode,async t=>{
 const {env,invoke,db}=await emptyFixture();
 db.exec("CREATE TRIGGER fail_claim BEFORE INSERT ON journal BEGIN SELECT RAISE("+
   (mode==="zero"?"IGNORE":"ABORT,'storage unavailable'")+"); END");
 const held=t.mock.method(env.AUTHORITY,"reservePolicyCreation");
 const f=t.mock.method(globalThis,"fetch",async()=>Response.json({data:[]}));
 assert.deepEqual(await invoke(post),{error:"reconcile_required_do_not_retry"});
 assert.equal(held.mock.callCount(),1);
 assert.equal(db.prepare("select count(*) n from journal").get().n,0);
 assert.deepEqual(f.mock.calls.map(x=>x.arguments[1].method),["GET"]);
});
test("self-test advertises replacement of an existing receipt",async()=>{
 const {rpc}=setup();
 const tools=(await rpc("tools/list")).result.tools;
 assert.equal(tools.find(x=>x.name==="assurance_self_test").annotations.destructiveHint,true);
});
for(const state of ["lost","rejected","incomplete","wrong_request"])
 test("reservation outcome "+state,async t=>{
   const {env,invoke,db}=await emptyFixture();
   const f=t.mock.method(globalThis,"fetch",async()=>Response.json({data:[]}));
   env.AUTHORITY.reservePolicyCreation=async(_,c)=>{
     if(state==="lost")throw Error();
     if(state==="incomplete")return null;
     return {request:state==="wrong_request"?"other_request":c.request,app:c.app,decision:"rejected",committed:false};
   };
   assert.deepEqual(await invoke(post),{error:state==="rejected"?"reservation_rejected_no_hold":"reconcile_required_do_not_retry"});
   assert.equal(db.prepare("select count(*) n from journal").get().n,0);
   assert.deepEqual(f.mock.calls.map(x=>x.arguments[1].method),["GET"]);
 });
for(const mode of ["finalization","all_updates"])
 test("policy reference checkpoint before readback "+mode,async t=>{
   const {invoke,db}=await emptyFixture();
   db.exec("CREATE TRIGGER no_final BEFORE UPDATE "+(mode==="finalization"?"OF outcome ":"")+"ON journal BEGIN SELECT RAISE(ABORT,'offline'); END");
   let p;
   const f=t.mock.method(globalThis,"fetch",async(url,o)=>{
     if(url.includes("/wallets?"))return Response.json({data:[]});
     if(o.body)p=responsePolicy("checkpoint_policy",o.body);
     else assert.equal(db.prepare("select policy from journal").get().policy,p.id);
     return Response.json(p);
   });
   assert.equal((await invoke(post)).error,"uncertain_reconcile_manually");
   const row=db.prepare("select * from journal").get();
   assert.equal(row.outcome,"claimed");
   assert.equal(row.policy,mode==="finalization"?"checkpoint_policy":null);
   assert.equal((await invoke(post)).error,"already_claimed_do_not_retry");
   assert.equal(f.mock.callCount(),mode==="finalization"?3:2);
 });
