import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read = path => readFileSync(new URL('../../../'+path, import.meta.url),'utf8');
test('candidate downloads are exact copies of canonical SVG references, separate from NXN distribution',()=>{
 for(const id of ['horizontal-light','horizontal-dark','stacked-light','stacked-dark','app-icon']){
  assert.equal(read('apps/web/public/brand/keystone-candidate/'+id+'.svg'),read('packages/ui/assets/brand/keystone-candidate/'+id+'.svg'));
 }
 const page=read('apps/web/app/company/brand/page.tsx');
 assert.ok(page.includes('Website candidate / evaluation only'));
 assert.ok(page.includes('Established NXN distribution'));
 assert.ok(page.includes('certification remain outstanding'));
});
