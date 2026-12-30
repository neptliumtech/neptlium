import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL('../../../packages/ui/assets/brand/sovereign-flow-candidate/'+name, import.meta.url),'utf8');
test('Sovereign Flow lockups preserve descender clearance and outlined lettering',()=>{
 for(const tone of ['dark','light']){
 const svg=read('horizontal-'+tone+'.svg');
 assert.match(svg,/viewBox="0 0 266 55"/);
 assert.match(svg,/translate\(62 9\)/);
 assert.doesNotMatch(svg,/<text\b/);
 const mark=read('mark-'+tone+'.svg');
 for(const path of mark.matchAll(/d="([^"]+)"/g)) assert.ok(svg.includes(path[0]));
 }
});
test('Sovereign Flow icon candidates share approved emblem geometry',()=>{
 const mark=read('mark-dark.svg');
 for(const name of ['app-icon.svg','favicon.svg']){
 const svg=read(name);
 assert.match(svg,/viewBox="0 0 120 120"/);
 for(const path of mark.matchAll(/d="([^"]+)"/g)) assert.ok(svg.includes(path[0]));
 }
});
