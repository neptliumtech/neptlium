const service = {name:"neptlium-privy-assurance",version:"0.4.0-rc6"};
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
async function provider(env,id,remember) {
  if(id!==undefined && !valid(id)) throw Error();
  const response=await fetch("https://api.privy.io/v1/policies"+(id?"/"+id:""),{
    method:id?"GET":"POST",redirect:"error",signal:AbortSignal.timeout(6000),
    headers:{"privy-app-id":env.PRIVY_PROD_APP_ID,authorization:"Basic "+btoa(env.PRIVY_PROD_APP_ID+":"+(id?env.PRIVY_PROD_READ_SECRET:env.PRIVY_PROD_WRITE_SECRET)),
      "content-type":"application/json",accept:"application/json"},body:id?undefined:body
  });
  if(!response.ok || !/^application\/json(?:;|$)/i.test(response.headers.get("content-type")||"")) throw Error();
  const p=await response.json();
  if(id===undefined && valid(p?.id)) await remember(p.id);
  if(!valid(p?.id) || (id && p.id!==id) || p.version!=="1.0" || !Array.isArray(p.rules) ||
     typeof p.chain_type!=="string") throw Error();
  return p;
}
async function approval(env,actor,app,digest,firstPolicy,principal) {
  try {
    const {request,reviewer,issued,expires,signature}=JSON.parse(env.PRODUCTION_PROBE_APPROVAL);
    if(typeof signature!=="string" || signature.length!==88) return;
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
      return {request,reviewer,issued,expires,signature,operation,tenant,release,boundId};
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
  const policyAccess=enabled && valid(env.PRIVY_PROD_POLICY_ID) &&
    principal.policyId===env.PRIVY_PROD_POLICY_ID && principal.policyTenant===principal.tenant;
  const previous=enabled?await query("SELECT outcome FROM journal WHERE app=? AND tenant=? AND actor=?",app,principal.tenant,actor).first():null;
  if(name==="assurance_status") return result({operatorCode:actor,local:await local(),target:"production",version:service.version,
    authenticationCheck:readCheck?"configured":"locked",
    productionRead:policyAccess?"configured_unverified":"locked",
    productionWrite:writeReady?"requires_signed_approval":"locked",policyDigest:digest,probe:previous?.outcome??"not disclosed"});
  if(!enabled) return fail("production_access_locked");
  if(name==="privy_read_policy") {
    const id=env.PRIVY_PROD_POLICY_ID;
    if(!valid(id)) return fail("no_bound_policy");
    if(!policyAccess) return fail("policy_access_denied");
    const p=await provider(env,id);
    return result({read:"envelope_only",policyFingerprint:await hash(p.id),ruleCount:p.rules.length,probeMatches:matches(p)});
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
    if(!policyAccess) return fail("policy_access_denied");
    await provider(env,env.PRIVY_PROD_POLICY_ID);
  }
  // Trusted API must consume this approval and reserve all creation paths for
  // the app until reconciliation. A wallet list response is never that proof.
  const command=Object.freeze({...grant,actor,app,digest});
  let held;
  try {
    held=await env.AUTHORITY.reservePolicyCreation(principal.authorization,command);
  } catch {return fail("reconcile_required_do_not_retry")}
  if(exact(held,["request","app","decision","committed"]) &&
     held.request===grant.request && held.app===app &&
     held.decision==="rejected" && held.committed===false)
    return fail("reservation_rejected_no_hold");
  if(!object(held) || !valid(held.reservation) || held.exclusive!==true ||
     held.reviewerAuthorized!==true || held.policyReadback!==true ||
     (firstPolicy && held.emptyInventory!==true) ||
     !Object.entries(command).every(([key,value])=>held[key]===value))
    return fail("reconcile_required_do_not_retry");
  try {
    const claim=await query("INSERT OR IGNORE INTO journal(request,app,actor,reviewer,digest,operation,tenant,release,reservation,created,expires,outcome) SELECT ?,?,?,?,?,?,?,?,?,unixepoch(),?,'claimed' WHERE unixepoch() < ?",
    grant.request,app,actor,grant.reviewer,digest,grant.operation,grant.tenant,grant.release,held.reservation,grant.expires,grant.expires).run();
    if(claim.meta.changes!==1) return fail("reconcile_required_do_not_retry");
  } catch {
    return fail("reconcile_required_do_not_retry");
  }
  let policy=null, outcome="uncertain";
  try {
    // Revalidate the non-expiring exclusive hold after the durable claim.
    // The authority must never release it on timeout or a lost response.
    if(await env.AUTHORITY.confirmSubmission(principal.authorization,held.reservation,command)!==true ||
       now()>=grant.expires) throw Error();
    const created=await provider(env,undefined,async reference=>{
      policy=reference;
      const saved=await query("UPDATE journal SET policy=? WHERE request=? AND outcome='claimed' AND policy IS NULL",
        reference,grant.request).run();
      if(saved.meta.changes!==1) throw Error();
    });
    if(matches(created)) {
      const fetched=await provider(env,policy);
      if(matches(fetched) && created.rules[0].id===fetched.rules[0].id &&
         created.created_at===fetched.created_at) outcome="verified";
    }
  } catch { /* No automatic retries. */ }
  try {
    const done=await query("UPDATE journal SET outcome=?,policy=coalesce(policy,?),finished=unixepoch() WHERE request=? AND outcome='claimed'",outcome,policy,grant.request).run();
    if(done.meta.changes===1 && outcome==="verified")
      return result({write:"verified",readBack:"verified",attachment:"unverified",policyFingerprint:await hash(policy)});
  } catch { /* The original claim still blocks duplicate requests. */ }
  return fail("uncertain_reconcile_manually");
}

// API-side entry only. Never export the private adapter or accept a caller-supplied
// principal, environment, credentials, approval, policy, URL or provider arguments.
export function createCommands(env) {
  return Object.freeze({async execute(proof,name) {
    if(!env.AUTHORITY || typeof proof!=="string" || !proof ||
       !["assurance_self_test","assurance_status","privy_verify_read","privy_read_policy","privy_create_probe"].includes(name))
      return fail("identity_required");
    try {
    const principal=await env.AUTHORITY.authorize(proof,name);
    if(!object(principal) || principal.environment!=="production" ||
       principal.tool!==name || principal.app!==env.PRODUCTION_APP_SHA256 ||
       typeof principal.app!=="string" || !/^[a-f0-9]{64}$/.test(principal.app) || !valid(principal.authorization) ||
       !valid(principal.subject) || !valid(principal.tenant) ||
       typeof principal.release!=="string" || !/^[a-f0-9]{64}$/.test(principal.release) || principal.member!==true ||
       principal.releaseVerified!==true) return fail("identity_required");
    return await call(name,principal,env);
    } catch {return fail("unverified_do_not_retry")}
  }});
}
