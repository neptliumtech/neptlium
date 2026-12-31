// Server-side composition candidate; no transport, no key generation or signing.
// A separately reviewed app supplies an authenticated principal, stored approval,
// the existing viem recoverMessageAddress function, and an isolated DB driver.
import { randomBytes, createHash } from 'node:crypto';
import { digest, inspectPersonal } from './policy-assurance.mjs';
const deny = () => new Error('Personal wallet ownership denied');
const hash = s => createHash('sha256').update(s,'utf8').digest('hex');
const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const validPrincipal = p => p?.provider==='SUPABASE_AUTH' && p.assuranceLevel==='aal2' && uuid(p.id) && uuid(p.providerSubject);

export function challengeMessage(row) {
  if (!row || !uuid(row.principal_id) || !uuid(row.subject_id) ||
    typeof row.id !== 'string' || !/^[a-f0-9]{48}$/.test(row.id) ||
    typeof row.nonce !== 'string' || !/^[a-f0-9]{64}$/.test(row.nonce) ||
    row.context?.domain !== 'personal' || row.context?.environment !== 'development' || row.context?.chain_id !== 84532 ||
    typeof row.issued_at !== 'string' || typeof row.expires_at !== 'string' ||
    !Number.isFinite(Date.parse(row.issued_at)) || Date.parse(row.expires_at)-Date.parse(row.issued_at)!==300000) throw deny();
  return ['Neptlium Personal wallet ownership only — NOT a payment, transfer or transaction.',
    'NPT-PRIVY-SEC-002 / DEVELOPMENT / BASE-SEPOLIA / 84532',
    'Principal: '+row.principal_id, 'Subject SHA256: '+hash(row.subject_id),
    'Wallet: '+row.context.address,'Context SHA256: '+digest(row.context),
    'Challenge: '+row.id,'Nonce: '+row.nonce,'Issued: '+row.issued_at,'Expires: '+row.expires_at].join('\n');
}

// Query contract: pg-compatible driver; no arbitrary SQL, no PostgREST exposure.
// Only a trusted service may hold this driver. Parameters are bound, never interpolated.
export function createPersonalStore(connect) {
  async function tx(fn, serializable = false) {
    const client = await connect();
    try {
      await client.query(serializable ? 'BEGIN ISOLATION LEVEL SERIALIZABLE' : 'BEGIN');
      const value = await fn(client);
      await client.query('COMMIT');
      return value;
    } catch {
      await client.query('ROLLBACK').catch(()=>{});
      throw deny(); // uncertain commits are reconciled by inspection, never blindly retried
    } finally { client.release(); }
  }
  return {
    issue: (id,principal,subject,context,nonce,observedAt) => tx(async c =>
      (await c.query('select npt_privy_personal.issue($1,$2,$3,$4,$5,$6) as challenge',
        [id,principal,subject,context,nonce,observedAt])).rows[0]?.challenge),
    find: (id,principal,subject) => tx(async c =>
      (await c.query('select to_jsonb(challenges) as challenge from npt_privy_personal.challenges where id=$1 and principal_id=$2 and subject_id=$3',
        [id,principal,subject])).rows[0]?.challenge),
    consume: (row,proof,observedAt) => tx(async c =>
      (await c.query('select npt_privy_personal.consume($1,$2,$3,$4,$5,$6,$7,$8,$9) as outcome',
        [row.id,row.principal_id,row.subject_id,row.context,row.nonce,row.issued_at,row.expires_at,proof,observedAt])).rows[0]?.outcome,true),
  };
}

export function createPersonalOwnership({store,config,resolveApproval,recoverMessageAddress,request=fetch,now=Date.now}) {
  async function assurance(principal) {
    if (!validPrincipal(principal)) throw deny();
    const approved = await resolveApproval(principal); // trusted storage only; no client-supplied provider IDs
    return inspectPersonal({config,approved,principal,request,now});
  }
  return {
    async issue(principal) {
      const evidence = await assurance(principal);
      const id=randomBytes(24).toString('hex'); const nonce=randomBytes(32).toString('hex');
      const row = await store.issue(id,principal.id,principal.providerSubject,evidence.context,nonce,evidence.observed_at);
      if (!row || row.id!==id || row.nonce!==nonce || row.principal_id!==principal.id || row.subject_id!==principal.providerSubject ||
          digest(row.context)!==digest(evidence.context) || row.consumed_at!==null) throw deny();
      return {challenge_id:row.id,message:challengeMessage(row),expires_at:row.expires_at};
    },
    async confirm(principal,challengeId,signature) {
      if (!validPrincipal(principal) || typeof challengeId!=='string' || !/^[a-f0-9]{48}$/.test(challengeId) ||
          typeof signature!=='string' || !/^0x[0-9a-fA-F]{130}$/.test(signature)) throw deny();
      const row = await store.find(challengeId,principal.id,principal.providerSubject);
      if (!row || row.id!==challengeId || row.principal_id!==principal.id || row.subject_id!==principal.providerSubject ||
          row.consumed_at!==null || now() < Date.parse(row.issued_at) || now() >= Date.parse(row.expires_at)) throw deny();
      const message=challengeMessage(row);
      let recovered;
      try { recovered=await recoverMessageAddress({message,signature}); } catch { throw deny(); }
      if (typeof recovered!=='string' || recovered.toLowerCase()!==row.context.address) throw deny();
      const evidence=await assurance(principal);
      if (digest(evidence.context)!==digest(row.context)) throw deny();
      if (await store.consume(row,hash(message+'\n'+signature.toLowerCase()),evidence.observed_at)!=='BOUND') throw deny();
      return {ownership_verified:true,environment:'development',domain:'personal',financial_authority:false,
        signing_authorized:false,funding_authorized:false};
    }
  };
}
