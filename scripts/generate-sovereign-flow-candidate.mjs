import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'packages/ui/assets/brand/sovereign-flow-candidate');
const out = resolve(source, 'distribution');
const requireWeb = createRequire(resolve(root, 'apps/web/package.json'));
const sharp = createRequire(requireWeb.resolve('next/package.json'))('sharp');
const check = process.argv.includes('--check');
const outputs = new Map();
const mark = readFileSync(resolve(source, 'mark-dark.svg'), 'utf8').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1];
const svg = (body) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'+body+'</svg>';
const bg = '<rect width="120" height="120" fill="#152B32"/>';
const inset = '<g transform="translate(31.2 30) scale(.6)">'+mark+'</g>';
const full = svg(bg+'<g transform="translate(21.6 20) scale(.8)">'+mark+'</g>');
const maskable = svg(bg+inset);
const render = (source, size) => sharp(Buffer.from(source), {density: 288}).resize(size,size).png().toBuffer();
const icoParts = [];
for (const size of [16,24,32,48,64,128,180,192,256,512,1024]) {
 const png = await render(full,size);
 outputs.set('icon-'+size+'.png',png);
 if ([16,32,48,256].includes(size)) icoParts.push({size,png});
}
const header = Buffer.alloc(6+16*icoParts.length);
header.writeUInt16LE(1,2); header.writeUInt16LE(icoParts.length,4);
let offset = header.length;
icoParts.forEach(({size,png},i)=>{const at=6+16*i; header[at]=header[at+1]=size===256?0:size;header.writeUInt16LE(1,at+4);header.writeUInt16LE(32,at+6);header.writeUInt32LE(png.length,at+8);header.writeUInt32LE(offset,at+12);offset+=png.length;});
outputs.set('favicon.ico',Buffer.concat([header,...icoParts.map(x=>x.png)]));
outputs.set('ios-1024.png',await sharp(Buffer.from(full)).resize(1024,1024).removeAlpha().png().toBuffer());
for(const size of [192,512]) outputs.set('maskable-'+size+'.png',await render(maskable,size));
outputs.set('android-adaptive-foreground.svg',Buffer.from(svg(inset)));
outputs.set('android-adaptive-background.svg',Buffer.from(svg(bg)));
outputs.set('manifest.json',Buffer.from(JSON.stringify({identity:'sovereign-flow-candidate',certified:false,assets:[...outputs].map(([file,data])=>({file,sha256:createHash('sha256').update(data).digest('hex')}))},null,2)+'\n'));
if(!check) mkdirSync(out,{recursive:true});
for(const [name,data] of outputs){const path=resolve(out,name);if(check){try{if(!readFileSync(path).equals(data))throw Error('drift');}catch{console.error('Missing or changed: '+name);process.exitCode=1;}}else writeFileSync(path,data);}
console.log((check?'Checked ':'Generated ')+outputs.size+' candidate assets');
