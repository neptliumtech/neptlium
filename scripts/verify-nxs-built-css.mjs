import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
export const surfaces = ['web', 'app', 'treasury', 'pay', 'admin', 'docs', 'status'];
export const fontFiles = [
  'geist-latin.woff2',
  'geist-latin-ext.woff2',
  'geist-mono-latin.woff2',
  'geist-mono-latin-ext.woff2',
];
const requiredTokens = [
  '--font-sans', '--font-geist', '--font-geist-mono', '--font-mono',
  '--color-canvas', '--color-surface-1', '--color-text-primary',
  '--color-border-default', '--color-border-focus', '--color-accent-primary',
  '--color-accent-primary-foreground', '--color-financial-positive',
  '--color-financial-negative', '--motion-duration-fast',
];

export function assertBuiltNxs(css, surface) {
  if (/@theme\b\s*(?:[\w-]+\s*)?\{/.test(css)) {
    throw new Error(surface + ': uncompiled Tailwind theme directive in emitted CSS');
  }
  for (const token of requiredTokens) {
    if (!new RegExp('(?:^|[;{])\\s*' + token + '\\s*:').test(css)) {
      throw new Error(surface + ': missing emitted declaration ' + token);
    }
  }
  if (!/@font-face\s*\{/.test(css) || !css.includes('Neptlium Geist') || !css.includes('Neptlium Geist Mono')) {
    throw new Error(surface + ': missing shared local Geist font faces');
  }
  for (const font of fontFiles) {
    if (!css.includes('/fonts/' + font)) throw new Error(surface + ': missing emitted font URL ' + font);
  }
}

function walkCss(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkCss(path));
    else if (entry.isFile() && entry.name.endsWith('.css')) files.push(path);
  }
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const selected = process.argv.slice(2);
  if (!selected.length || selected.some(surface => !surfaces.includes(surface))) {
    throw new Error('Specify one or more of: ' + surfaces.join(', '));
  }
  for (const surface of selected) {
    const app = resolve(root, 'apps', surface);
    const paths = walkCss(join(app, '.next', 'static'));
    if (!paths.length) throw new Error(surface + ': no compiled CSS assets found');
    assertBuiltNxs(paths.map(path => readFileSync(path, 'utf8')).join('\n'), surface);
    for (const font of [...fontFiles, 'OFL.txt', 'README.md']) {
      if (!readFileSync(join(app, 'public', 'fonts', font)).equals(readFileSync(join(root, 'apps/web/public/fonts', font)))) {
        throw new Error(surface + ': font provenance/parity mismatch ' + font);
      }
    }
    console.log(surface + ': compiled NXS declarations, font references and public asset parity verified (' + paths.length + ' CSS assets)');
  }
}
