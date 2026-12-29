import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '../../..');
const tokens = readFileSync(resolve(root, 'packages/ui/src/styles/tokens.css'), 'utf8');
const appCss = readFileSync(resolve(root, 'apps/app/app/global.css'), 'utf8');
const treasuryCss = readFileSync(resolve(root, 'apps/treasury/app/global.css'), 'utf8');

test('canonical token authority contains approved Neptlium palette and semantics', () => {
  for (const value of ['#090c11', '#0c1625', '#10151e', '#eef0f3', '#9ca8b8', '#006e65', '#70c9b9', '#f1f2f3']) {
    assert.match(tokens.toLowerCase(), new RegExp(value));
  }
  for (const token of [
    '--color-background',
    '--color-surface-interactive',
    '--color-text-primary',
    '--color-brand',
    '--color-financial-positive',
    '--color-financial-negative',
    '--color-status-pending',
    '--color-status-processing',
    '--color-status-complete',
    '--color-status-failed',
    '--color-status-restricted',
    '--color-status-reconciling',
    '--text-display-xl',
    '--text-financial-xl',
    '--container-operational',
  ]) {
    assert.match(tokens, new RegExp(token));
  }
});

test('canonical token authority supports deliberate light and dark appearances', () => {
  assert.match(tokens, /html\[data-theme='light'\]/);
  assert.match(tokens, /html\[data-theme='dark'\]/);
  assert.match(tokens, /prefers-reduced-motion/);
});

test('Capital and Treasury consume the shared token authority', () => {
  assert.match(appCss, /@neptlium\/ui\/styles\/tokens\.css/);
  assert.match(treasuryCss, /@neptlium\/ui\/styles\/tokens\.css/);
  assert.doesNotMatch(treasuryCss, /--app-teal:\s*#[0-9a-f]/i);
  assert.doesNotMatch(treasuryCss, /--app-black:\s*#[0-9a-f]/i);
});

function declarations(block: string): Map<string, string> {
  return new Map(Array.from(block.matchAll(/(--[\w-]+):\s*([^;]+);/g), ([, name, value]) => [name, value.trim()]));
}

function resolveColor(values: Map<string, string>, name: string, seen = new Set<string>()): string {
  assert.ok(!seen.has(name), `Cyclic token: ${name}`);
  seen.add(name);
  const value = values.get(name);
  assert.ok(value, `Missing token: ${name}`);
  const alias = /^var\((--[\w-]+)\)$/.exec(value);
  if (alias) return resolveColor(values, alias[1], seen);
  assert.match(value, /^#[0-9a-f]{6}$/i, `Expected opaque color for ${name}`);
  return value;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(a: string, b: string): number {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('Sovereign semantic text, filled status pairs and focus meet contrast thresholds in both themes', () => {
  const foundation = /@theme\s*\{([^}]+)\}/.exec(tokens);
  const light = /html\[data-theme='light'\]\s*\{([^}]+)\}/.exec(tokens);
  assert.ok(foundation && light);
  const darkValues = declarations(foundation[1]);
  const lightValues = new Map([...darkValues, ...declarations(light[1])]);
  const surfaces = ['canvas', 'surface-1', 'surface-2', 'surface-3', 'card', 'panel', 'surface-inset', 'surface-interactive', 'sidebar', 'sidebar-surface-secondary', 'sidebar-surface-raised'];
  const roles = ['success', 'danger', 'warning', 'info', 'financial-positive', 'financial-negative', 'financial-neutral', 'status-offline', 'status-pending', 'status-processing', 'status-complete', 'status-failed', 'status-restricted', 'status-reconciling', 'text-muted'];
  for (const [theme, values] of [['dark', darkValues], ['light', lightValues]] as const) {
    const check = (foreground: string, background: string, minimum: number) => {
      const ratio = contrast(resolveColor(values, `--color-${foreground}`), resolveColor(values, `--color-${background}`));
      assert.ok(ratio >= minimum, `${theme}: ${foreground} on ${background}: ${ratio.toFixed(2)} < ${minimum}`);
    };
    for (const surface of surfaces) {
      for (const role of roles) check(role, surface, 4.5);
      check('border-focus', surface, 3);
      check('chart-projected', surface, 3);
    }
    for (const role of ['success', 'danger', 'warning', 'info']) check(`${role}-foreground`, role, 4.5);
    check('accent-primary-foreground', 'accent-primary', 4.5);
  }
});
