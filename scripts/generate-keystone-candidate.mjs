import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYSTONE_MARK_PATH as mark, KEYSTONE_WORDMARK_PATH as word, KEYSTONE_COLORS as colors } from '../packages/ui/src/shell/keystoneGeometry.ts';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = 'packages/ui/assets/brand/keystone-candidate/';
const svg = (v,c)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v}" role="img" aria-label="Neptlium">${c}</svg>\n`;
const mp = c=>`<path fill="${c}" d="${mark}"/>`;
const wp = c=>`<path fill="${c}" fill-rule="evenodd" d="${word}"/>`;
const outputs = {};
for (const [n,c] of Object.entries(colors)) outputs['mark-'+n+'.svg']=svg('0 0 64 38',mp(c));
for (const [n,m,w] of [['light',colors.petroleum,colors.ink],['dark',colors.platinum,colors.white],['mono-dark',colors.ink,colors.ink],['mono-light',colors.white,colors.white]]) {
 outputs['horizontal-'+n+'.svg']=svg('0 0 254 40',`<g transform="translate(0 1)">${mp(m)}</g><g transform="translate(80 12)">${wp(w)}</g>`);
 outputs['stacked-'+n+'.svg']=svg('0 0 180 86',`<g transform="translate(58 4)">${mp(m)}</g><g transform="translate(5 62)">${wp(w)}</g>`);
}
outputs['wordmark.svg']=svg('0 0 170 16',wp(colors.ink));
outputs['wordmark-white.svg']=svg('0 0 170 16',wp(colors.white));
outputs['app-icon.svg']=svg('0 0 64 64',`<rect width="64" height="64" rx="12" fill="#152B32"/><g transform="translate(7 17) scale(.78)">${mp(colors.white)}</g>`);
for (const [name,content] of Object.entries(outputs)) { const path=resolve(root,dir,name); if(process.argv.includes('--check')) { if(readFileSync(path,'utf8')!==content) throw new Error('Keystone drift: '+name); } else { mkdirSync(dirname(path),{recursive:true}); writeFileSync(path,content); } }
console.log('Keystone candidate: '+Object.keys(outputs).length+' SVG assets');
