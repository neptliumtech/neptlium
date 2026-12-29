import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const files = execFileSync('git', ['ls-files', '-z', '--', 'apps/web', 'packages/ui/src'], {
  cwd: fileURLToPath(root),
  encoding: 'utf8',
}).split('\0');
const candidates = /\b(?:bg|text|border|ring|outline|accent|fill|stroke)-((?:surface|status|text|border|accent|financial|canvas|primary|secondary|success|danger|warning|info)(?:-[a-z0-9]+)+)(?=[\s"'\x60)\]/]|$)/g;

test('public Web semantic color utilities resolve to shared or Web declarations', () => {
  const styles = files.filter((path) => path.endsWith('.css')).map(read).join('\n');
  const roles = new Set(Array.from(styles.matchAll(/--color-([\w-]+)\s*:/g), (match) => match[1]));
  const missing = new Set();
  for (const file of files) {
    if (!file.startsWith('apps/web/') || !/\.(?:tsx|jsx)$/.test(file) || /\/(?:unit|tests?)\//.test(file)) continue;
    for (const [utility, role] of read(file).matchAll(candidates)) {
      const isTextSize = utility.startsWith('text-') && styles.includes(`--text-${role}:`);
      if (!roles.has(role) && !isTextSize) missing.add(`${file}: ${utility}`);
    }
  }
  assert.deepEqual([...missing], []);
});

test('public Web serves its canonical Geist assets and favicon', () => {
  assert.match(read('apps/web/app/globals.css'), /@neptlium\/ui\/styles\/fonts\.css/);
  assert.equal(read('apps/web/public/icon.svg'), read('packages/ui/assets/brand/neptlium-app-icon.svg'));
  const fonts = read('packages/ui/src/styles/fonts.css');
  for (const [, filename] of fonts.matchAll(/url\('\/fonts\/([^']+\.woff2)'\)/g)) {
    const asset = readFileSync(new URL(`apps/web/public/fonts/${filename}`, root));
    assert.equal(asset.toString('ascii', 0, 4), 'wOF2', filename);
  }
  assert.match(read('apps/web/public/fonts/OFL.txt'), /SIL OPEN FONT LICENSE/i);
});
