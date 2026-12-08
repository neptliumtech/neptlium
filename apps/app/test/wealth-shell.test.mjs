import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

const shell = read('../../packages/ui/src/shell/AppShell.tsx');
const sidebar = read('../../packages/ui/src/shell/Sidebar.tsx');
const palette = read('../../packages/ui/src/shell/CommandPalette.tsx');
const accountMenu = read('../../packages/ui/src/shell/AccountMenu.tsx');
const layout = read('app/dashboard/layout.tsx');
const experience = read('components/product/OperatingExperience.tsx');
const wealthLayout = read('components/product/WealthLayout.tsx');
const overview = experience.slice(
  experience.indexOf('export function OverviewExperience'),
  experience.indexOf('export function CapitalExperience'),
);

test('compact shared shell keeps 44px navigation rows and a 56px header', () => {
  assert.match(shell, /h-\[56px\]/);
  assert.match(shell, /w-\[64px\][^"]*xl:w-\[220px\]/);
  assert.match(sidebar, /min-h-11/);
  assert.match(sidebar, /focus-visible:outline-2 focus-visible:outline-border-focus/);
});

test('header search only navigates to existing routes and owns one shortcut', () => {
  assert.match(palette, /router\.push\(item\.href\)/);
  assert.doesNotMatch(palette, /fetch\(|method:/);
  assert.match(palette, /event\.metaKey \|\| event\.ctrlKey/);
  assert.match(palette, /if \(!triggerRef\.current\?\.offsetParent\) return;/);
  assert.match(palette, /role="combobox"/);
  assert.match(palette, /role="listbox"/);
  assert.match(layout, /<CommandPalette items=\{commandItems\} \/>/);
  assert.match(layout, /filterNavByRole\(dashboardCommandItems, role\)/);
});

test('account menu closes on Escape and outside pointer and returns focus', () => {
  assert.match(accountMenu, /event\.key === "Escape"/);
  assert.match(accountMenu, /pointerdown/);
  assert.match(accountMenu, /triggerRef\.current\?\.focus\(\)/);
  assert.match(accountMenu, /aria-expanded=\{open\}/);
});

test('Overview keeps unknown figures distinct from zero', () => {
  assert.match(wealthLayout, /aria-label=\{`\$\{label\} not available`\}/);
  assert.match(experience, /<UnknownFigure label=\{label\} \/>/);
  assert.match(overview, /aria-label="Invested value not available"/);
  assert.match(experience, /view\.kind === 'ZERO' \?/);
  assert.doesNotMatch(overview, /\$0|0\.00/);
  assert.match(overview, /Invested value appears once a verified portfolio valuation exists/);
});
