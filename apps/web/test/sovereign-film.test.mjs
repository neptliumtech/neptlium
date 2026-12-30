import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('film is opt-in, silent, motion-aware and has accessible controls',()=>{
 const film=read('components/sovereign-film.tsx');
 assert.match(read('components/sovereign-backdrop.tsx'),/NEXT_PUBLIC_NEPTLIUM_FILM === 'candidate'/);
 assert.match(film,/muted loop playsInline/);
 assert.match(film,/prefers-reduced-motion: reduce/);
 assert.match(film,/Pause background motion/);
 assert.match(film,/onError=/);
 assert.match(film,/\.pause\(\)/);
});

test('film pauses outside viewport and respects explicit pause on return',()=>{
 const film=read('components/sovereign-film.tsx');
 assert.match(film,/IntersectionObserver/);
 assert.match(film,/document\.hidden/);
 assert.match(film,/!wantsMotion\.current/);
 assert.match(film,/observer\.disconnect\(\)/);
 assert.match(film,/removeEventListener\('visibilitychange'/);
});
