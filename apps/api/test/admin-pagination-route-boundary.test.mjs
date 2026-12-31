import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleAdminRoute } from '../dist/admin-routes.js';
import { SupabaseAdminRepository } from '../dist/admin-repository.js';

const paths = [
  'users','deposits','fundings','withdrawals/pending','withdrawals',
  'withdrawals/canonical','withdrawals/pending/canonical','transactions',
  'allocations/pending','allocations','reconciliation/runs','reconciliation/items','webhooks/provider',
];
const error=(status,code)=>e=>e.status===status&&e.code===code;
function fixture(role, assuranceLevel, contentRange) {
  const calls=[];
  const repository=new SupabaseAdminRepository('https://synthetic.invalid','sb_secret_synthetic_fixture',async (url,init={})=>{
    const resource=new URL(url).pathname.split('/').at(-1);
    const method=init.method??'GET';
    calls.push({resource,method,range:new Headers(init.headers).get('range')});
    if(resource==='user_roles') return Response.json(role===null?[]:[{role}]);
    if(resource==='platform_audit_events'&&method==='POST') return new Response(null,{status:201});
    return Response.json([], {headers:contentRange===undefined?{}:{'content-range':contentRange}});
  });
  const invoke=path=>handleAdminRoute({method:'GET',path:'/v1/admin/'+path,query:new URLSearchParams({page:'0'}),headers:{},body:undefined,requestId:'synthetic',clientAddress:'127.0.0.1'},{
    repository, principal:{id:'fixture-user',assuranceLevel},accessToken:'synthetic',environment:'TEST',
    treasuryRepository:new Proxy({}, {get(){throw Error('out-of-scope treasury dependency invoked')}}),
    productHealth:new Proxy({}, {get(){throw Error('out-of-scope product monitor invoked')}}),
  });
  return {calls,invoke};
}
for (const path of paths) {
  test(path+' AAL1 denied before role/list reads',async()=>{
    const f=fixture('super_admin','aal1','*/0');
    await assert.rejects(()=>f.invoke(path),error(403,'admin_mfa_required'));
    assert.deepEqual(f.calls.map(x=>x.resource),['platform_audit_events']);
  });
  test(path+' AAL2 ordinary role denied before list reads',async()=>{
    const f=fixture('operator','aal2','*/0');
    await assert.rejects(()=>f.invoke(path),error(403,'admin_forbidden'));
    assert.deepEqual(f.calls.map(x=>x.resource),['user_roles','platform_audit_events']);
  });
  test(path+' super_admin AAL2 unavailable for unknown exact count',async()=>{
    const f=fixture('super_admin','aal2',undefined);
    await assert.rejects(()=>f.invoke(path),error(503,'admin_data_unavailable'));
    assert.equal(f.calls.filter(x=>x.range==='0-49').length,1);
    assert.equal(f.calls.some(x=>x.resource==='platform_audit_events'),false);
  });
  test(path+' super_admin AAL2 returns known-empty only on valid exact zero',async()=>{
    const f=fixture('super_admin','aal2','*/0');
    const result=await f.invoke(path);
    assert.deepEqual(result.data,path==='withdrawals/pending'?{rows:[],totalAmount:0}:path==='allocations/pending'?[]:{rows:[],total:0});
    assert.equal(f.calls.filter(x=>x.range==='0-49').length,1);
  });
}
