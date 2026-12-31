import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url),'utf8');
test('shared identity components expose Keystone without changing the default NXN identity',()=>{
 const source=read('packages/ui/src/shell/NeptliumMark.tsx');
 assert.equal((source.match(/identity = 'nxn'/g)||[]).length,2);
 for(const role of ['MARK_PATH','VIEWBOX','WORDMARK_PATH','WORDMARK_VIEWBOX']) assert.ok(source.includes('KEYSTONE_'+role));
 assert.ok(source.includes("16 / 170"));
 assert.ok(source.includes('fillRule="evenodd"'));
 assert.ok(source.includes('aria-hidden={decorative || undefined}'));
});
test('Keystone reference assets retain explicit accessible vector geometry',()=>{
 const source=read('packages/ui/src/shell/keystoneGeometry.ts');
 const mark=JSON.parse(source.match(/KEYSTONE_MARK_PATH = (.*);/)[1]);
 for(const tone of ['petroleum','ink','white','platinum']){
 const svg=read('packages/ui/assets/brand/keystone-candidate/mark-'+tone+'.svg');
 assert.ok(svg.includes(mark)); assert.ok(svg.includes('viewBox="0 0 64 38"')); assert.ok(svg.includes('aria-label="Neptlium"'));
 }
});

test('public website defaults to Keystone with explicit candidate preview',()=>{
 const source=read('apps/web/components/brand.tsx');
 assert.ok(read('apps/web/lib/brand-identity.ts').includes(": 'keystone-candidate'"));
 assert.ok(read('apps/web/lib/brand-identity.ts').includes('NEXT_PUBLIC_NEPTLIUM_IDENTITY'));
 assert.match(source, /<NeptliumMark[^>]*identity=\{websiteIdentity\}/);
 assert.match(source, /<NeptliumWordmark[^>]*identity=\{websiteIdentity\}/);
});

test('stablecoin education links Portfolio to a non-executing learning guide',()=>{
 const learn=read('apps/web/app/learn/page.tsx');
 const portfolio=read('apps/web/app/portfolio/page.tsx');
 assert.ok(learn.includes("id: 'stablecoins'"));
 assert.ok(learn.includes('Direct redemption has eligibility requirements'));
 assert.ok(learn.includes('does not enable transfers, conversion or custody'));
 assert.ok(portfolio.includes('/learn#stablecoins'));
});

test('public browser and social metadata use the same Keystone path while preserving historical assets',()=>{
 const source=read('packages/ui/src/shell/keystoneGeometry.ts');
 const mark=JSON.parse(source.match(/KEYSTONE_MARK_PATH = (.*);/)[1]);
 assert.ok(read('apps/web/public/keystone-icon.svg').includes(mark));
 assert.ok(read('apps/web/lib/brand-identity.ts').includes('/keystone-icon.svg'));
 for(const file of ['apple-icon','opengraph-image']) assert.ok(read('apps/web/app/'+file+'.tsx').includes('KEYSTONE_MARK_PATH'));
 assert.ok(read('apps/web/public/icon.svg').includes('M3 28.5'));
});
