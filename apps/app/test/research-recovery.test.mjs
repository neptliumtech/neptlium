import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getComparableCompanies,
  getCompanyProfile,
  searchCompanies,
} from '../lib/company-intelligence.ts';
import {
  companyHref,
  comparableTickers,
  readResearchQuery,
  researchHref,
} from '../lib/research/query.ts';

const index = {
  0: { cik_str: 100, ticker: 'BASE', title: 'Base class' },
  1: { cik_str: 100, ticker: 'BASE-B', title: 'Base class B' },
  2: { cik_str: 200, ticker: 'DOWN', title: 'Unavailable company' },
};

test('research query parsing keeps safe retry links and bounds distinct peer tickers', () => {
  assert.equal(readResearchQuery(['A', 'B']), '');
  assert.equal(readResearchQuery('A'.repeat(101)).length, 100);
  assert.deepEqual(comparableTickers('BASE, BASE-b, base-B, ?, DOWN, X, Y, Z', 'BASE'), [
    'BASE-B',
    'DOWN',
    'X',
    'Y',
  ]);
  assert.equal(researchHref('100 / Base'), '/dashboard/company-intelligence?q=100+%2F+Base');
  assert.equal(
    companyHref('BASE-B', 'A,B'),
    '/dashboard/company-intelligence/company/BASE-B?compare=A%2CB',
  );
});

test('SEC CIK matches both listing classes and peer lookup preserves partial failure', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    if (url.pathname.endsWith('/company_tickers.json')) return Response.json(index);
    if (url.pathname.includes('0000000200')) return new Response(null, { status: 503 });
    if (url.pathname.startsWith('/submissions/')) {
      return Response.json({
        name: 'Base Inc',
        tickers: ['BASE', 'BASE-B'],
        exchanges: ['NYSE', 'Nasdaq'],
      });
    }
    return Response.json({ facts: {} });
  });

  assert.deepEqual(
    (await searchCompanies('0000000100')).map(({ ticker }) => ticker),
    ['BASE', 'BASE-B'],
  );
  const secondClass = await getCompanyProfile('base-b');
  assert.equal(secondClass.ticker, 'BASE-B');
  assert.equal(secondClass.exchange, 'Nasdaq');
  assert.equal(await getCompanyProfile('MISSING'), null);
  const comparison = await getComparableCompanies(['BASE-B', 'DOWN', 'MISSING'], null);
  assert.deepEqual(
    comparison.companies.map(({ ticker }) => ticker),
    ['BASE-B'],
  );
  assert.deepEqual(comparison.unresolved, [
    { ticker: 'DOWN', reason: 'unavailable' },
    { ticker: 'MISSING', reason: 'not_found' },
  ]);
});

test('SEC outage stays distinguishable from an empty company search', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  await assert.rejects(searchCompanies('BASE-B'), /SEC source unavailable/);
});
