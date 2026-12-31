// Unmounted development candidate. No provider mutations or signing methods.
import { createHash } from 'node:crypto';
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const DID = /^did:privy:[A-Za-z0-9_-]{1,128}$/;
const HEX = /^[a-f0-9]{64}$/;
const ADDR = /^0x[0-9a-f]{40}$/;
const ORIGIN = 'https://api.privy.io';
const err = () => new Error('Privy personal assurance rejected');
const rec = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const empty = v => Array.isArray(v) && v.length === 0;
const iso = v => typeof v === 'string' && Number.isFinite(Date.parse(v)) && new Date(Date.parse(v)).toISOString() === v;
const id = v => typeof v === 'string' && ID.test(v);
const uniqueIds = a => Array.isArray(a) && a.length <= 10 && a.every(id) && new Set(a).size === a.length;

// Complete deterministic JSON digest: object key order is irrelevant; array
// order remains meaningful. Reject unsafe integers, non-JSON and excessive depth.
function canonical(v, depth = 0) {
  if (depth > 20) throw err();
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number' && Number.isSafeInteger(v)) return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(x => canonical(x, depth + 1)).join(',') + ']';
  if (rec(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)) {
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k],depth+1)).join(',') + '}';
  }
  throw err();
}
export function digest(v) {
  const data = canonical(v);
  if (Buffer.byteLength(data) > 262144) throw err();
  return createHash('sha256').update(data).digest('hex');
}

// Scope: independently reviewed inline, literal conditions only. External
// condition sets, aggregations, automations, and unknown rule shapes are denied.
// Hash matching proves configuration equality, not safe policy semantics.
export function policyDigest(policy) {
  if (!rec(policy) || !id(policy.id) || policy.chain_type !== 'ethereum' || policy.version !== '1.0' ||
      !Array.isArray(policy.rules) || !policy.rules.length || policy.rules.length > 100 ||
      !(policy.owner_id === null || id(policy.owner_id)) ||
      Object.keys(policy).some(k => !['id','name','chain_type','rules','owner_id','version','created_at'].includes(k))) throw err();
  for (const r of policy.rules) {
    if (!rec(r) || !id(r.id) || typeof r.method !== 'string' || !['ALLOW','DENY'].includes(r.action) ||
        !Array.isArray(r.conditions) || r.conditions.length > 50 ||
        Object.keys(r).some(k=>!['id','name','method','conditions','action'].includes(k))) throw err();
    for (const c of r.conditions) {
      if (!rec(c) || c.field_source !== 'ethereum_transaction' || typeof c.field !== 'string' ||
          typeof c.operator !== 'string' || !['string','boolean','number'].includes(typeof c.value) ||
          Object.keys(c).some(k=>!['field_source','field','operator','value'].includes(k))) throw err();
    }
  }
  return digest(policy);
}

async function boundedJson(response) {
  if (response.status !== 200 || !response.body) { await response.body?.cancel(); throw err(); }
  const reader = response.body.getReader();
  let bytes = 0; const chunks = [];
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 262144) throw err();
      chunks.push(Buffer.from(value));
    }
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!rec(parsed)) throw err();
    return parsed;
  } finally { await reader.cancel().catch(()=>{}); }
}

// Inputs must originate from authenticated server storage/independent review;
// never accept these from a browser or MCP call. Credential type and dashboard
// app/environment must be verified independently; no live activation here.
export async function inspectPersonal({ config, approved, principal, request = fetch, now = Date.now }) {
  try {
    const start = now();
    if (config?.environment !== 'development' || config?.domain !== 'personal' ||
      !id(config.appId) || typeof config.readOnlySecret !== 'string' ||
      !config.readOnlySecret || config.readOnlySecret.length > 4096 ||
      approved?.app_id !== config.appId || approved?.domain !== 'personal' ||
      approved?.environment !== 'development' || approved?.chain_id !== 84532 ||
      principal?.provider !== 'SUPABASE_AUTH' || principal?.assuranceLevel !== 'aal2' ||
      typeof principal.id !== 'string' || typeof principal.providerSubject !== 'string' ||
      approved.principal_id !== principal.id || approved.supabase_subject !== principal.providerSubject ||
      !id(approved.wallet_id) || !id(approved.owner_quorum_id) ||
      typeof approved.privy_user_id !== 'string' || !DID.test(approved.privy_user_id) ||
      typeof approved.address !== 'string' || !ADDR.test(approved.address) || /^0x0{40}$/.test(approved.address) ||
      !iso(approved.approved_at) || !iso(approved.expires_at) ||
      Date.parse(approved.approved_at) > start || Date.parse(approved.expires_at) <= start ||
      Date.parse(approved.expires_at) - Date.parse(approved.approved_at) > 86400000 ||
      !rec(approved.policy_digests) || !uniqueIds(Object.keys(approved.policy_digests)) ||
      !Object.keys(approved.policy_digests).length ||
      !Object.values(approved.policy_digests).every(v => typeof v === 'string' && HEX.test(v))) throw err();
    const get = async (resource, key) => {
      if (resource === 'users' ? !DID.test(key) : !['wallets','key_quorums','policies'].includes(resource) || !id(key)) throw err();
      return boundedJson(await request(ORIGIN + '/v1/' + resource + '/' + encodeURIComponent(key),{
        method:'GET', redirect:'error', signal:AbortSignal.timeout(5000),
        headers:{authorization:'Basic '+Buffer.from(config.appId+':'+config.readOnlySecret).toString('base64'),
          'privy-app-id':config.appId,accept:'application/json'}
      }));
    };
    const identityEvidence = async () => {
      const u = await get('users',approved.privy_user_id);
      if (u.id !== approved.privy_user_id || u.is_guest !== false || !Array.isArray(u.linked_accounts)) throw err();
      const identities = u.linked_accounts.filter(a=>rec(a) && a.type==='custom_auth');
      if (identities.length !== 1 || identities[0].custom_user_id !== principal.providerSubject) throw err();
      // Discard all other linked accounts (PII); no raw user response is retained.
      return {privy_user_id:u.id,supabase_subject:principal.providerSubject};
    };
    const identity = await identityEvidence();
    const w = await get('wallets',approved.wallet_id);
    const q = await get('key_quorums',approved.owner_quorum_id);
    const expectedIds = Object.keys(approved.policy_digests).sort();
    if (w.id !== approved.wallet_id || w.owner_id !== approved.owner_quorum_id ||
        w.chain_type !== 'ethereum' || typeof w.address !== 'string' || w.address.toLowerCase() !== approved.address ||
        w.archived_at !== null || w.exported_at !== null || w.imported_at !== null ||
        w.parent_wallet_id !== null || !empty(w.additional_signers) ||
        (w.automations !== undefined && !empty(w.automations)) ||
        (w.custody !== undefined && w.custody !== null) ||
        (w.chain !== undefined && w.chain !== null) ||
        (w.authorization_threshold !== undefined && w.authorization_threshold !== 1) ||
        !uniqueIds(w.policy_ids) || JSON.stringify([...w.policy_ids].sort()) !== JSON.stringify(expectedIds) ||
        q.id !== approved.owner_quorum_id || q.authorization_threshold !== 1 ||
        !Array.isArray(q.user_ids) || q.user_ids.length !== 1 || q.user_ids[0] !== approved.privy_user_id ||
        !empty(q.authorization_keys) || (q.key_quorum_ids !== undefined && !empty(q.key_quorum_ids))) throw err();
    if (w.entity !== undefined && w.entity !== null &&
        (!rec(w.entity) || w.entity.type !== 'user' || w.entity.id !== approved.privy_user_id)) throw err();
    const actual = Object.create(null);
    for (const policyId of expectedIds) {
      const p = await get('policies',policyId);
      if (p.id !== policyId || policyDigest(p) !== approved.policy_digests[policyId]) throw err();
      actual[policyId] = approved.policy_digests[policyId];
    }
    // Re-read wallet/quorum after policy reads, rejecting observed drift; no
    // provider-wide snapshot guarantee or protection against subsequent changes.
    if (digest(await get('wallets',approved.wallet_id)) !== digest(w) ||
        digest(await get('key_quorums',approved.owner_quorum_id)) !== digest(q) ||
        digest(await identityEvidence()) !== digest(identity)) throw err();
    const end = now();
    if (end < start || end-start > 30000 || Date.parse(approved.expires_at) <= end) throw err();
    return { context:{domain:'personal',environment:'development',chain_id:84532,
      app_id:config.appId,privy_user_id:approved.privy_user_id,wallet_id:approved.wallet_id,
      owner_quorum_id:approved.owner_quorum_id,address:approved.address,
      policy_digest:digest(actual),approval_digest:digest(approved),
      evidence_digest:digest({identity,wallet:w,quorum:q,policies:actual})},
      observed_at:new Date(end).toISOString(), financial_authority:false,signing_authorized:false,
      funding_authorized:false,identity_link_verified:true };
  } catch { throw err(); }
}
