// Trusted executable probe for the registered metadata defect, not candidate-provided logic.
// Reads the exact checked-out route and invokes its metadata helper; fail closed on dynamic metadata.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const [root, mode, ...routes] = process.argv.slice(2);
const allow = new Set(['/capital','/portfolio','/company','/security','/allocation']);
const require = (condition) => { if (!condition) throw Error('Title probe contract rejected'); };
require(['repeated','clean'].includes(mode) && routes.length > 0 && routes.length <= allow.size
  && new Set(routes).size===routes.length && routes.every(r=>allow.has(r)));
const layout = fs.readFileSync(path.join(root,'apps/web/app/layout.tsx'),'utf8');
const template = layout.match(/title:\s*\{\s*default:\s*['"][^'"]+['"],\s*template:\s*['"](%s — Neptlium)['"]/);
require(template);
const {createPageMetadata}=await import(pathToFileURL(path.join(root,'apps/web/lib/seo.ts')).href);
for (const route of routes) {
  const dir=path.join(root,'apps/web/app',route.slice(1));
  require(!['layout.tsx','layout.ts','layout.js','layout.jsx'].some(n=>fs.existsSync(path.join(dir,n))));
  const text=fs.readFileSync(path.join(dir,'page.tsx'),'utf8');
  require(/import\s*\{\s*createPageMetadata\s*\}\s*from\s*['"]@\/lib\/seo['"]/.test(text));
  const m=text.match(/export const metadata\s*=\s*createPageMetadata\(\{\s*title:\s*(['"])([^'"\n]+)\1,\s*description:\s*(['"])([^'"\n]+)\3,\s*path:\s*(['"])(\/[^'"]+)\5,\s*\}\);/);
  require(m && m[6]===route);
  const result=createPageMetadata({title:m[2],description:m[4],path:route});
  let title;
  if(typeof result.title==='string') title=template[1].replace('%s',result.title);
  else if(result.title && typeof result.title.absolute==='string') title=result.title.absolute;
  else throw Error('Unexpected metadata title shape');
  const count=(title.match(/\bNeptlium\b/gi)||[]).length;
  require(mode==='repeated'?count>1:count===1);
}
console.log('Registered title probe passed');
