import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rails = fs.readFileSync('../../packages/ui/src/components/CapitalRails.tsx', 'utf8');
const tokens = fs.readFileSync('../../packages/ui/src/styles/tokens.css', 'utf8');
const design = fs.readFileSync('../../docs/experience/DESIGN_SYSTEM.md', 'utf8');
const home = fs.readFileSync('./app/page.tsx', 'utf8');

test('Capital Rails centerlines derive from the canonical geometric mark', () => {
  const mark = fs.readFileSync('../../packages/ui/assets/brand/neptlium-mark-ink.svg', 'utf8');
  const component = fs.readFileSync('../../packages/ui/src/shell/NeptliumMark.tsx', 'utf8');
  const geometry = mark.match(/<path[^>]* d="([^"]+)"/)?.[1];
  assert.ok(geometry);
  assert.ok(component.includes(geometry));
  const polygons = [...geometry.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)Z/g)];
  assert.equal(polygons.length, 3);
  const centerline = (polygon) => {
    const [a,b,c,d,e,f,g,h] = polygon.slice(1).map(Number);
    const midpoint = (x,y) => Number(((x+y)*0.8).toFixed(6));
    return [[midpoint(a,g),midpoint(b,h)],[midpoint(c,e),midpoint(d,f)]];
  };
  const expected = [polygons[0],polygons[2],polygons[1]].map(centerline);
  const actual = [...rails.matchAll(/'M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)'/g)].map(m => m.slice(1).map(Number));
  assert.equal(actual.length, 3);
  for (let i=0;i<3;i++) {
    const [start,end] = expected[i];
    const forward = [...start,...end];
    const reverse = [...end,...start];
    assert.ok(JSON.stringify(actual[i]) === JSON.stringify(forward) || JSON.stringify(actual[i]) === JSON.stringify(reverse));
  }
  const positions = rails.match(/const positions = \[([\s\S]*?)\] as const;/)?.[1];
  assert.ok(positions);
  const nodes = [...positions.matchAll(/\[([\d.]+), ([\d.]+)\]/g)].map(m=>m.slice(1).map(Number));
  assert.equal(nodes.length,8);
  for (const [x,y] of nodes) {
    assert.ok(actual.some(([a,b,c,d]) => {
      const t = ((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2);
      return t >= -0.001 && t <= 1.001 && Math.hypot(x-a-t*(c-a),y-b-t*(d-b)) < 0.1;
    }), 'node must align with a canonical rail');
  }
  for (const variant of ['movement','position','allocation','evidence','treasury','infrastructure','security']) {
    assert.match(rails,new RegExp(variant + ": \\["));
  }
  assert.ok(rails.includes('transform={transforms[index]}'));
  assert.ok(rails.includes('pathLength="1"'));
  assert.ok(rails.includes('aria-label={decorative ? undefined : label}'));
  assert.ok(rails.includes('aria-hidden={decorative || undefined}'));
  for (const state of ['complete','restricted','failed','reconciling','authorized']) assert.ok(rails.includes(state + ':'));
});

test('Capital Rails use canonical semantic tokens and reduced motion', () => {
  for (const token of ['--rail-shadow', '--rail-structural', '--rail-active', '--rail-evidence']) {
    assert.match(tokens, new RegExp(token));
  }
  assert.match(tokens, /prefers-reduced-motion: reduce/);
  assert.match(tokens, /\.n-capital-rails/);
});

test('institutional homepage uses commercial discovery rather than Capital Rails', () => {
  assert.match(home, /<HomeBackground \/>/);
  assert.match(home, /COMMERCIAL_SOLUTIONS\.map/);
  assert.match(home, /PRODUCTS\.map/);
  assert.doesNotMatch(home, /CapitalRails|SignatureHeroObject/);
});

test('design authority documents extension rules and financial authority boundaries', () => {
  assert.match(design, /Neptlium Capital Rails/);
  assert.match(design, /Provider confirmation never receives the Available treatment/);
  assert.match(design, /Future developers MUST extend CapitalRails/);
});
