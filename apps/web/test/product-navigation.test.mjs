import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
test('all six product routes share accessible product navigation',()=>{
 for(const route of ['personal','business','portfolio','investments','payments','treasury']) assert.ok(readFileSync(new URL('../app/'+route+'/page.tsx',import.meta.url),'utf8').includes('<ProductNavigation route="/'+route+'" />'));
 assert.match(readFileSync(new URL('../components/product-navigation.tsx',import.meta.url),'utf8'),/aria-current=/);
});
