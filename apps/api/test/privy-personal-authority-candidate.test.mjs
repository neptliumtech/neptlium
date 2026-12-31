import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverMessageAddress } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { policyDigest } from '../../../docs/financial/npt-privy-sec-002/policy-assurance.mjs';
import { createPersonalOwnership } from '../../../docs/financial/npt-privy-sec-002/ownership.mjs';

test('Personal candidate verifies a real EIP-191 proof for the complete context, not a transaction', async () => {
  // Ephemeral synthetic keys only; neither addresses nor keys are logged.
  const owner = privateKeyToAccount(generatePrivateKey());
  const other = privateKeyToAccount(generatePrivateKey());
  const address = owner.address.toLowerCase();
  const principal = { id:'11111111-1111-4111-8111-111111111111',provider:'SUPABASE_AUTH',
    providerSubject:'22222222-2222-4222-8222-222222222222',assuranceLevel:'aal2' };
  const now = () => Date.parse('2026-12-31T12:00:00.000Z');
  const config = { domain:'personal',environment:'development',appId:'fixture',readOnlySecret:'synthetic-only' };
  const policy = { id:'fixture_policy',name:'Fixture only',version:'1.0',chain_type:'ethereum',owner_id:null,
    rules:[{id:'fixture_rule',name:'Deny fixture',method:'eth_sendTransaction',conditions:[],action:'DENY'}] };
  const approved = { domain:'personal',environment:'development',chain_id:84532,app_id:config.appId,
    principal_id:principal.id,supabase_subject:principal.providerSubject,privy_user_id:'did:privy:fixture',
    owner_quorum_id:'fixture_quorum',wallet_id:'fixture_wallet',address,
    approved_at:'2026-12-31T11:00:00.000Z',expires_at:'2026-12-31T13:00:00.000Z',
    policy_digests:{ fixture_policy:policyDigest(policy) } };
  const records={
    users:{id:approved.privy_user_id,is_guest:false,linked_accounts:[{type:'custom_auth',custom_user_id:principal.providerSubject}]},
    wallets:{id:approved.wallet_id,address,chain_type:'ethereum',owner_id:approved.owner_quorum_id,
      archived_at:null,exported_at:null,imported_at:null,parent_wallet_id:null,additional_signers:[],policy_ids:['fixture_policy']},
    key_quorums:{id:approved.owner_quorum_id,authorization_threshold:1,authorization_keys:[],user_ids:[approved.privy_user_id]},
    policies:policy
  };
  let row;let bindings=0;
  const store={
    issue:async(id,p,s,context,nonce)=>row={id,principal_id:p,subject_id:s,context,nonce,
      issued_at:new Date(now()).toISOString(),expires_at:new Date(now()+300000).toISOString(),consumed_at:null},
    find:async()=>row,
    consume:async ()=>{ if(row.consumed_at) return 'CONSUMED';row.consumed_at=new Date(now()).toISOString();bindings++;return 'BOUND'; }
  };
  const service=createPersonalOwnership({store,config,resolveApproval:async()=>approved,recoverMessageAddress,now,
    request:async (url,init)=>{assert.equal(init.method,'GET'); const r=records[new URL(url).pathname.split('/')[2]];
      return new Response(JSON.stringify(r),{status:200});}});
  const c=await service.issue(principal);
  await assert.rejects(service.confirm(principal,c.challenge_id,await other.signMessage({message:c.message})));
  await assert.rejects(service.confirm(principal,c.challenge_id,await owner.signMessage({message:c.message+' altered'})));
  const sig=await owner.signMessage({message:c.message});
  assert.equal((await service.confirm(principal,c.challenge_id,sig)).ownership_verified,true);
  await assert.rejects(service.confirm(principal,c.challenge_id,sig));
  assert.equal(bindings,1);
});
