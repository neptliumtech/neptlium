import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../packages/ui/src/styles/tokens.css',import.meta.url),'utf8');
for(const [name,value] of Object.entries({'near-black':'101214',petroleum:'152b32',platinum:'bfc5cb',white:'ffffff',titanium:'788489',sage:'829a96'})) assert.ok(css.includes('--mineral-'+name+': #'+value+';'));
assert.ok(!/#(?:f5f2e9|005c57|70c9b9|006e65)\b/i.test(css));
const luminance=h=>{const c=h.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
for(const [a,b] of [['ffffff','152b32'],['bfc5cb','101214'],['101214','ffffff'],['46565a','ffffff'],['bfc5cb','152b32']]){const x=luminance(a),y=luminance(b);assert.ok((Math.max(x,y)+.05)/(Math.min(x,y)+.05)>=4.5,a+'/'+b);}
console.log('Sovereign Mineral palette and reference contrast pairs passed');
