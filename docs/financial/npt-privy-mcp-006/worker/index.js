const service = {name:"neptlium-privy-assurance",version:"0.4.0-rc3"};
const protocols=["2026-07-28","2025-11-25","2025-06-18","2025-03-26"];
const tools = [
  ["assurance_status","Read this caller's last local receipt, operator code and configuration gates. No Privy request.",true,false],
  ["assurance_self_test","Save and read back a fresh private connector receipt. Replaces only your prior test receipt. Does not contact Privy.",false,false],
  ["privy_verify_read","Check production read authentication with GET /v1/wallets?limit=1. Discards the response body. No wallet details returned or retained.",true,true],
  ["privy_read_policy","Inspect only the configured production policy by ID. No wallet access.",true,true],
  ["privy_create_probe","Create one policy without requesting attachment. Check the policy response with GET. This does not verify attachment state. Requires independent signed approval. Never retry an uncertain result.",false,true]
].map(([name,description,readOnlyHint,openWorldHint])=>({
  name,description,inputSchema:{type:"object",properties:{},additionalProperties:false},
  annotations:{readOnlyHint,openWorldHint,destructiveHint:name==="privy_create_probe",idempotentHint:readOnlyHint}
}));
const bytes = s=>new TextEncoder().encode(s);
const hash = async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes(s))),n=>n.toString(16).padStart(2,"0")).join("");
const decode = s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const valid = s=>typeof s==="string" && /^[a-zA-Z0-9_-]{8,96}$/.test(s);
const object = x=>x!==null && typeof x==="object" && !Array.isArray(x);
const result = (value,isError=false)=>({content:[{type:"text",text:JSON.stringify(value)}],isError});
const fail = code=>result({error:code},true);
const now = ()=>Math.floor(Date.now()/1000);
const domain = "NPT-PRIVY-MCP-006";
const body = JSON.stringify({version:"1.0",name:"NPT production assurance 006",chain_type:"ethereum",
  rules:[{name:"Reject transfer to zero",method:"eth_sendTransaction",conditions:[
    {field_source:"ethereum_transaction",field:"to",operator:"eq",value:"0x"+"0".repeat(40)}
  ],action:"DENY"}]});
// Strict subset of the Privy v1 response. Reject unknown fields until reviewed.
const exact=(value,keys)=>object(value) && Object.keys(value).length===keys.length &&
  keys.every(key=>Object.hasOwn(value,key));
function matches(policy) {
  const expected=JSON.parse(body), rule=policy.rules[0], wanted=expected.rules[0];
  return exact(policy,["id","name","chain_type","rules","version","owner_id","created_at"]) &&
    policy.owner_id===null && Number.isSafeInteger(policy.created_at) && policy.created_at>0 &&
    exact(rule,["id","name","method","conditions","action"]) && valid(rule.id) &&
    policy.name===expected.name && policy.chain_type===expected.chain_type &&
    policy.rules.length===1 && rule?.name===wanted.name && rule.action===wanted.action &&
    rule.method===wanted.method && Array.isArray(rule.conditions) && rule.conditions.length===1 &&
    exact(rule.conditions[0],Object.keys(wanted.conditions[0])) &&
    Object.entries(wanted.conditions[0]).every(([k,v])=>rule.conditions[0][k]===v);
}
async function provider(env,id) {
  if(id!==undefined && !valid(id)) throw Error();
  const response=await fetch("https://api.privy.io/v1/policies"+(id?"/"+id:""),{
    method:id?"GET":"POST",redirect:"error",signal:AbortSignal.timeout(6000),
    headers:{"privy-app-id":env.PRIVY_PROD_APP_ID,authorization:"Basic "+btoa(env.PRIVY_PROD_APP_ID+":"+(id?env.PRIVY_PROD_READ_SECRET:env.PRIVY_PROD_WRITE_SECRET)),
      "content-type":"application/json",accept:"application/json"},body:id?undefined:body
  });
  if(!response.ok || !/^application\/json(?:;|$)/i.test(response.headers.get("content-type")||"")) throw Error();
  const p=await response.json();
  if(!valid(p?.id) || (id && p.id!==id) || p.version!=="1.0" || !Array.isArray(p.rules) ||
     typeof p.chain_type!=="string") throw Error();
  return p;
}
async function approval(env,actor,app,digest,firstPolicy,principal) {
  try {
    const {request,reviewer,issued,expires,signature}=JSON.parse(env.PRODUCTION_PROBE_APPROVAL);
    if(!valid(request)||!valid(reviewer)||reviewer===actor||reviewer!==env.REVIEWER_CODE ||
       !Number.isSafeInteger(issued)||!Number.isSafeInteger(expires)||issued>now()||
       expires<=now()||expires-issued>900) return;
    // Separate signed intent. Existing approvals never authorize the first-policy path.
    const operation=firstPolicy?"privy.policy.create.first.unattached":"privy.policy.create";
    const {tenant,release}=principal;
    const boundId=firstPolicy?null:env.PRIVY_PROD_POLICY_ID;
    const message=JSON.stringify([domain,"production",operation,app,tenant,release,boundId,actor,reviewer,request,digest,issued,expires]);
    const key=await crypto.subtle.importKey("raw",decode(env.REVIEWER_PUBLIC_KEY),"Ed25519",false,["verify"]);
    if(await crypto.subtle.verify("Ed25519",key,decode(signature),bytes(message)))
      return {request,reviewer,expires,operation,tenant,release,boundId};
  } catch { return; }
}
async function verifyRead(env) {
  const r=await fetch("https://api.privy.io/v1/wallets?limit=1",{
    method:"GET",redirect:"error",signal:AbortSignal.timeout(6000),cache:"no-store",
    headers:{"privy-app-id":env.PRIVY_PROD_APP_ID,accept:"application/json",
      authorization:"Basic "+btoa(env.PRIVY_PROD_APP_ID+":"+env.PRIVY_PROD_READ_SECRET)}
  });
  await r.body?.cancel();
  if(r.status!==200 || !/^application\/json(?:;|$)/i.test(r.headers.get("content-type")||""))
    return fail([401,403].includes(r.status)?"read_denied":"read_unverified");
  return result({read:"verified",scope:"wallet-list HTTP 200",bodyRetained:false});
}
async function call(name,principal,env) {
  const actor=principal.subject;
  const query=(sql,...args)=>env.DB.prepare(sql).bind(...args);
  const local=()=>query("SELECT receipt,created FROM tenant_checks WHERE tenant=? AND actor=?",principal.tenant,actor).first();
  if(name==="assurance_self_test") {
    const receipt=crypto.randomUUID();
    await query("INSERT INTO tenant_checks(tenant,actor,receipt,created) VALUES(?,?,?,?) ON CONFLICT(tenant,actor) DO UPDATE SET receipt=excluded.receipt,created=excluded.created",principal.tenant,actor,receipt,now()).run();
    const saved=await local();
    return saved?.receipt===receipt?result({connector:"verified",receipt,privy:"not contacted"}):fail("storage_unverified");
  }
  const configured=env.PROVIDER_MODE==="production" &&
    valid(env.PRIVY_PROD_APP_ID) && !!env.PRIVY_PROD_READ_SECRET && await hash(env.PRIVY_PROD_APP_ID)===env.PRODUCTION_APP_SHA256;
  const readCheck=configured && actor===env.READ_CHECK_OPERATOR;
  if(name==="privy_verify_read") return readCheck?verifyRead(env):fail("production_access_locked");
  const enabled=configured && actor===env.OPERATOR_CODE;
  const digest=await hash(body);
  const app=enabled?await hash(env.PRIVY_PROD_APP_ID):null;
  const firstPolicy=env.FIRST_POLICY_MODE==="confirmed-empty" &&
    env.PRIVY_PROD_POLICY_ID===undefined && readCheck;
  const bound=env.FIRST_POLICY_MODE===undefined && valid(env.PRIVY_PROD_POLICY_ID);
  const writeReady=enabled && env.PRODUCTION_PROBE_ENABLED==="yes" &&
    !!env.PRIVY_PROD_WRITE_SECRET && env.PRIVY_PROD_WRITE_SECRET!==env.PRIVY_PROD_READ_SECRET &&
    (bound || firstPolicy) && valid(env.REVIEWER_CODE) && !!env.REVIEWER_PUBLIC_KEY && !!env.PRODUCTION_PROBE_APPROVAL;
  const previous=enabled?await query("SELECT outcome FROM journal WHERE app=? AND tenant=? AND actor=?",app,principal.tenant,actor).first():null;
  if(name==="assurance_status") return result({operatorCode:actor,local:await local(),target:"production",version:service.version,
    authenticationCheck:readCheck?"configured":"locked",
    productionRead:enabled && valid(env.PRIVY_PROD_POLICY_ID)?"configured_unverified":"locked",
    productionWrite:writeReady?"requires_signed_approval":"locked",policyDigest:digest,probe:previous?.outcome??"not disclosed"});
  if(!enabled) return fail("production_access_locked");
  if(name==="privy_read_policy") {
    const id=env.PRIVY_PROD_POLICY_ID;
    if(!valid(id)) return fail("no_bound_policy");
    const p=await provider(env,id);
    return result({read:"verified",policyFingerprint:await hash(p.id),ruleCount:p.rules.length,probeMatches:matches(p)});
  }
  if(name!=="privy_create_probe"||!writeReady) return fail("writes_disabled");
  const grant=await approval(env,actor,app,digest,firstPolicy,principal);
  if(!grant) return fail("independent_approval_required");
  if(previous) return fail("already_claimed_do_not_retry");
  // Empty state must also be independently confirmed before issuing first-policy approval.
  if(firstPolicy) {
    const auth=await verifyRead(env);
    if(auth.isError) return auth;
  } else {
    await provider(env,env.PRIVY_PROD_POLICY_ID);
  }
  // Trusted API must consume this approval and reserve all creation paths for
  // the app until reconciliation. A wallet list response is never that proof.
  const command={...grant,actor,app,digest};
  const held=await env.NEPTLIUM_API.reservePolicyCreation(principal.authorization,command);
  if(!object(held) || !valid(held.reservation) || held.exclusive!==true ||
     held.reviewerAuthorized!==true || held.policyReadback!==true ||
     (firstPolicy && held.emptyInventory!==true) ||
     !Object.entries(command).every(([key,value])=>held[key]===value))
    return fail("governance_evidence_required");
  const claim=await query("INSERT OR IGNORE INTO journal(request,app,actor,reviewer,digest,operation,tenant,release,reservation,created,expires,outcome) SELECT ?,?,?,?,?,?,?,?,?,unixepoch(),?,'claimed' WHERE unixepoch() < ?",
    grant.request,app,actor,grant.reviewer,digest,grant.operation,grant.tenant,grant.release,held.reservation,grant.expires,grant.expires).run();
  if(claim.meta.changes!==1) return fail("governance_evidence_required");
  let policy=null, outcome="uncertain";
  try {
    if(now()>=grant.expires) throw Error();
    const created=await provider(env);
    policy=created.id;
    if(matches(created)) {
      const fetched=await provider(env,policy);
      if(matches(fetched) && created.rules[0].id===fetched.rules[0].id &&
         created.created_at===fetched.created_at) outcome="verified";
    }
  } catch { /* No automatic retries. */ }
  try {
    const done=await query("UPDATE journal SET outcome=?,policy=?,finished=unixepoch() WHERE request=? AND outcome='claimed'",outcome,policy,grant.request).run();
    if(done.meta.changes===1 && outcome==="verified")
      return result({write:"verified",readBack:"verified",attachment:"unverified",policyFingerprint:await hash(policy)});
  } catch { /* The original claim still blocks duplicate requests. */ }
  return fail("uncertain_reconcile_manually");
}
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Neptlium · Privy Assurance</title>
<style>body{margin:0;background:#091921;color:#e4eeef;font:17px/1.6 system-ui}main{max-width:680px;margin:9vh auto;padding:24px}b,small{color:#64e1c1;letter-spacing:2px}h1{font-size:clamp(38px,7vw,62px);letter-spacing:-.05em;line-height:1.04}section{border-top:1px solid #33505a;padding:20px 0}p{color:#b4cad0}code{color:#89dec9}</style>
<main><b>NEPTLIUM</b> &nbsp; / &nbsp; NPT-PRIVY-MCP-006<h1>Privy assurance</h1>
<section><small>01 &nbsp; CONNECTOR</small><p>In ChatGPT, run <code>assurance_self_test</code> and compare the receipt with <code>assurance_status</code>. This checks private storage only.</p></section>
<section><small>02 &nbsp; PRODUCTION TARGET</small><p>Use <code>privy_verify_read</code> to check authentication without retaining wallet details. Use <code>privy_read_policy</code> only when a policy is configured. Run <code>assurance_status</code> first. A locked result means no provider access. The one-time creation test needs a separate credential and independent approval. If the result is uncertain, reconcile it in Privy before proceeding.</p></section>
<section><small>03 &nbsp; SCOPE</small><p>No wallet signing, transfers or policy attachment. Keep credentials out of chat.</p></section></main></html>`;
export default {async fetch(req,env) {
  const url=new URL(req.url);
  if(url.pathname==="/" && req.method==="GET") return new Response(page,{headers:{"content-type":"text/html; charset=utf-8","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}});
  if(url.pathname!=="/mcp") return new Response(null,{status:404});
  if(req.method!=="POST") return new Response(null,{status:405,headers:{allow:"POST"}});
  if(req.headers.has("origin") && req.headers.get("origin")!==url.origin) return new Response(null,{status:403});
  if(!/^application\/json(?:;|$)/i.test(req.headers.get("content-type")||"")) return new Response(null,{status:415});
  const declared=req.headers.get("MCP-Protocol-Version");
  if(declared!==null && !protocols.includes(declared)) return new Response(null,{status:400});
  const reader=req.body?.getReader(),decoder=new TextDecoder();
  let raw="",size=0,id=null;
  const reply=fields=>Response.json({jsonrpc:"2.0",id,...fields},{headers:{"cache-control":"no-store"}});
  const error=(code,message)=>reply({error:{code,message}});
  let rpc;
  try {
    while(reader) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.length;
      if(size>32768) return new Response(null,{status:413});
      raw+=decoder.decode(value,{stream:true});
    }
    rpc=JSON.parse(raw+decoder.decode());
  } catch {return error(-32700,"Parse error")}
  if(!object(rpc)||rpc.jsonrpc!=="2.0"||typeof rpc.method!=="string") return error(-32600,"Invalid request");
  if(rpc.id===undefined) return new Response(null,{status:202});
  if(typeof rpc.id!=="string" && !Number.isSafeInteger(rpc.id)) return error(-32600,"Invalid id");
  id=rpc.id;
  const {method,params}=rpc;
  if(method==="server/discover") return reply({result:{serverInfo:service,supportedVersions:protocols,capabilities:{tools:{}}}});
  if(method==="initialize") return reply({result:{serverInfo:service,protocolVersion:protocols.includes(params?.protocolVersion)?params.protocolVersion:protocols[0],capabilities:{tools:{}}}});
  if(method==="ping") return reply({result:{}});
  if(method==="tools/list") return reply({result:{tools}});
  if(method!=="tools/call") return error(-32601,"Unknown method");

  if(!tools.some(x=>x.name===params?.name)|| (params.arguments!==undefined &&
     (!object(params.arguments)||Object.keys(params.arguments).length))) return error(-32602,"Invalid parameters");
  // No identity from caller-declared user IDs. Only the governed service can
  // verify a delegated session and attest membership, app and active release.
  const proof=req.headers.get("authorization");
  if(!proof || !env.NEPTLIUM_API) return reply({result:fail("identity_required")});
  try {
    const principal=await env.NEPTLIUM_API.authorize(proof,params.name);
    if(!object(principal) || principal.environment!=="production" ||
       principal.tool!==params.name || principal.app!==env.PRODUCTION_APP_SHA256 ||
       !/^[a-f0-9]{64}$/.test(principal.app??"") || !valid(principal.authorization) ||
       !valid(principal.subject) || !valid(principal.tenant) ||
       !/^[a-f0-9]{64}$/.test(principal.release??"") || principal.member!==true ||
       principal.releaseVerified!==true) return reply({result:fail("identity_required")});
    return reply({result:await call(params.name,principal,env)});
  }
  catch {return reply({result:fail("unverified_do_not_retry")})}
}};
