import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
const page = source.match(/<section\b[^>]*aria-labelledby="home-title"[\s\S]*?<\/section>/)?.[0] ?? '';

test('homepage hero keeps two focused brand and journey actions', () => {
  assert.equal((page.match(/About Neptlium/g) ?? []).length, 1);
  assert.equal((page.match(/Explore solutions/g) ?? []).length, 1);
  assert.match(page, /href="\/company"/);
  assert.match(page, /href="\/solutions"/);
  assert.doesNotMatch(page, /Explore the Platform|View Investment Solutions/);
});

test('homepage prioritizes audience discovery before detailed solutions', () => {
 assert.ok(source.indexOf('aria-labelledby="audience-title"') < source.indexOf('aria-labelledby="solutions-title"'));
 assert.match(source, /styles.homeLanding/);
});

test('homepage has eight primary sections and retains consolidated discovery regions',()=>{
 assert.equal((source.match(/<section\b/g)??[]).length,8);
 for(const id of ['goals','works','research','resources']) assert.match(source,new RegExp('<div role="region"[^>]*aria-labelledby="'+id+'-title"'));
});

test('research remains within Personal capital, not Business Treasury',()=>{
 const personal=source.match(/<section[^>]*aria-labelledby="investors-title"[\s\S]*?<\/section>/)?.[0]??'';
 const business=source.match(/<section[^>]*aria-labelledby="business-title"[\s\S]*?<\/section>/)?.[0]??'';
 assert.match(personal,/aria-labelledby="research-title"/);
 assert.doesNotMatch(business,/research-title/);
});
