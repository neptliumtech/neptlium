import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(root, 'packages/ui/src/styles/tokens.css');
const target = resolve(root, 'packages/ui/src/styles/tokens.runtime.css');

export function projectRuntimeTokens(css) {
  // The canonical Tailwind declaration block contains ordinary custom
  // properties. Preserve every value, scope, ordering and media query.
  const blocks = css.match(/^@theme static\s*\{/gm) ?? [];
  if (blocks.length !== 1) throw new Error('Expected one canonical @theme static block');
  const runtime = css.replace(/^@theme static\s*\{/m, ':root {');
  if (/^\s*@theme\b/m.test(runtime)) throw new Error('Unexpected Tailwind theme directive in runtime projection');
  return '/* GENERATED from tokens.css by scripts/sync-nxs-runtime-tokens.mjs; DO NOT EDIT. */\n' + runtime;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] ?? '--check';
  const expected = projectRuntimeTokens(readFileSync(source, 'utf8'));
  if (mode === '--write') {
    writeFileSync(target, expected);
    console.log('Generated browser-valid NXS runtime tokens');
  } else if (mode === '--check') {
    if (readFileSync(target, 'utf8') !== expected) throw new Error('Runtime token projection is stale');
    console.log('Verified canonical NXS runtime token projection');
  } else {
    throw new Error('Use --check or --write');
  }
}
