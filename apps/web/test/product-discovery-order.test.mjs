import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
for(const [route,mode,anchor] of [['personal','portfolio','one-view-title'],['business','treasury','policies-title']]) {
 test(route+' exposes the synthetic experience before detailed product chapters',()=>{
 const source=readFileSync(new URL('../app/'+route+'/page.tsx',import.meta.url),'utf8');
 const demo='<ProductExperienceSection mode="'+mode+'" />';
 assert.equal(source.split(demo).length,2);
 assert.ok(source.indexOf(demo)<source.indexOf('aria-labelledby="'+anchor+'"'));
 });
}
