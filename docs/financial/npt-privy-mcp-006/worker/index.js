const service = {name:"neptlium-privy-assurance",version:"0.4.0-rc5"};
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
const object=x=>x!==null && typeof x==="object" && !Array.isArray(x);
const fail=error=>({content:[{type:"text",text:JSON.stringify({error})}],isError:true});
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
    return reply({result:await env.NEPTLIUM_API.execute(proof,params.name)});
  }
  catch {return reply({result:fail("unverified_do_not_retry")})}
}};
