import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MOTION_DURATION, MOTION_EASE } from '../../../packages/ui/src/theme/motion.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (path) => readFileSync(new URL(path, new URL('../../../', import.meta.url)), 'utf8');
const files = execFileSync('git', ['ls-files', '-z', '--', 'apps', 'packages/ui/src', 'packages/design-system'], { cwd: root, encoding: 'utf8' }).split('\0');
const tokens = read('packages/ui/src/styles/tokens.css');
const declared = (css) => Array.from(css.matchAll(/--color-([\w-]+)\s*:/g), (match) => match[1]);
const candidates = /\b(?:bg|text|border|ring|outline|accent|fill|stroke)-((?:surface|status|text|border|accent|financial|canvas|primary|secondary|success|danger|warning|info)(?:-[a-z0-9]+)+)(?=[\s"'\x60)\]/]|$)/g;

test('semantic color utilities resolve to a shared or owning stylesheet declaration', () => {
  const shared = declared(files.filter((path) => path.endsWith('.css') && path.startsWith('packages/')).map(read).join('\n'));
  const appTokens = new Map();
  for (const file of files) {
    if (!file.startsWith('apps/') || !file.endsWith('.css')) continue;
    const app = file.split('/')[1];
    appTokens.set(app, [...(appTokens.get(app) ?? []), ...declared(read(file))]);
  }
  const missing = new Set();
  for (const file of files) {
    if (!/\.(?:tsx|jsx)$/.test(file) || /\/tests?\//.test(file)) continue;
    const available = new Set([...shared, ...(appTokens.get(file.split('/')[1]) ?? [])]);
    for (const [utility, role] of read(file).matchAll(candidates)) {
      const isSharedTextSize = utility.startsWith('text-') && tokens.includes(`--text-${role}:`);
      if (!available.has(role) && !isSharedTextSize) missing.add(`${file}: ${utility}`);
    }
  }
  assert.deepEqual([...missing], []);
});

test('JavaScript interaction motion mirrors shared CSS timing and easing', () => {
  for (const [key, seconds] of Object.entries(MOTION_DURATION)) {
    const cssMs = tokens.match(new RegExp(`--motion-duration-${key}: (\\d+)ms`))?.[1];
    assert.equal(Number(cssMs), seconds * 1000, key);
  }
  for (const [key, suffix] of [['out', 'out'], ['inOut', 'in-out']]) {
    const css = tokens.match(new RegExp(`--motion-ease-${suffix}: cubic-bezier\\(([^)]+)\\)`))?.[1];
    assert.deepEqual(css?.split(',').map(Number), [...MOTION_EASE[key]], key);
  }
});

test('each Next.js surface serves the canonical fonts and favicon', () => {
  const originalIcon = read('packages/ui/assets/brand/neptlium-app-icon.svg');
  const assets = ['geist-latin.woff2', 'geist-latin-ext.woff2', 'geist-mono-latin.woff2', 'geist-mono-latin-ext.woff2', 'OFL.txt'];
  for (const app of ['web', 'app', 'treasury', 'admin', 'pay', 'docs', 'status']) {
    const css = app === 'web' ? 'globals.css' : 'global.css';
    assert.match(read(`apps/${app}/app/${css}`), /@neptlium\/ui\/styles\/fonts\.css/);
    assert.equal(read(`apps/${app}/public/icon.svg`), originalIcon);
    for (const asset of assets) {
      const file = (surface) => new URL(`../../../apps/${surface}/public/fonts/${asset}`, import.meta.url);
      assert.deepEqual(readFileSync(file(app)), readFileSync(file('web')), `${app}: ${asset}`);
    }
  }
});
