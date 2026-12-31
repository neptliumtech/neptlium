import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL('../../../packages/ui/assets/brand/sovereign-flow-candidate/'+name, import.meta.url),'utf8');
test('Sovereign Flow lockups preserve uppercase alignment and outlined lettering',()=>{
 for(const tone of ['dark','light']){
 const svg=read('horizontal-'+tone+'.svg');
 assert.match(svg,/viewBox="0 0 296 50"/);
 assert.match(svg,/translate\(60 8\.5\)/);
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

test('candidate website identity selects browser and social surfaces together',()=>{
 const web = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
 const config=web('lib/brand-identity.ts');
 assert.match(config,/sovereign-flow-candidate/);
 assert.match(config,/keystone-candidate/);
 assert.ok(config.includes('/sovereign-flow-icon.svg'));
 assert.equal(web('public/sovereign-flow-icon.svg'),read('favicon.svg'));
 assert.match(web('app/layout.tsx'),/logo: SITE.url \+ websiteIcon/);
 for(const name of ['apple-icon','opengraph-image']){
 const source=web('app/'+name+'.tsx');
 assert.ok(source.includes('isSovereignFlow'));
 assert.ok(source.includes('FLOW_MARK.map'));
 assert.ok(source.includes('KEYSTONE_MARK_PATH'));
 }
});

test('public evaluation vectors remain byte-identical to canonical candidate assets',()=>{
 for(const name of ["horizontal-light","horizontal-dark","mark-light","mark-dark","wordmark-light","wordmark-dark","mark-mono-light","mark-mono-dark","app-icon","favicon"]) assert.equal(readFileSync(new URL('../public/brand/sovereign-flow-candidate/'+name+'.svg',import.meta.url),'utf8'),read(name+'.svg'));
});
