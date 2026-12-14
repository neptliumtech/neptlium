import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {
  activityHref,
  activityStatusLabel,
  readActivityQuery,
} from '../app/dashboard/activity/query.ts';

test('activity pagination retains supported filters and clears stale offsets', () => {
  const query = readActivityQuery({
    q: '  Statement / 4  ',
    status: 'completed',
    asset: 'USDC',
    network: 'BASE',
    offset: '25',
  });
  assert.deepEqual(query, {
    q: 'Statement / 4',
    status: 'completed',
    asset: 'USDC',
    network: 'BASE',
    offset: 25,
    limit: 25,
  });
  assert.equal(
    activityHref(query, 50),
    '/dashboard/activity?view=history&q=Statement+%2F+4&status=completed&asset=USDC&network=BASE&offset=50',
  );
  assert.equal(
    activityHref(query, 0),
    '/dashboard/activity?view=history&q=Statement+%2F+4&status=completed&asset=USDC&network=BASE',
  );
});

test('activity ignores ambiguous, invalid and unsupported filters', () => {
  for (const offset of [
    '-12',
    '1.5',
    '1e3',
    '2147483648',
    '9007199254740992',
    `${'0'.repeat(79)}1x`,
    ['1', '2'],
  ]) {
    const query = readActivityQuery({
      offset,
      status: 'unsupported',
      q: ['a', 'b'],
      asset: 'a'.repeat(100),
    });
    assert.equal(query.offset, 0);
    assert.equal(query.status, '');
    assert.equal(query.q, '');
    assert.equal(query.asset.length, 80);
  }
  assert.equal(activityStatusLabel('completed'), 'Completed');
  assert.equal(activityStatusLabel('pending_review'), 'Pending review');
  assert.equal(activityStatusLabel('cancelled'), 'Cancelled');
  assert.equal(readActivityQuery({ status: 'pending_review' }).status, 'pending_review');
  assert.equal(readActivityQuery({ status: 'cancelled' }).status, 'cancelled');
  assert.equal(activityStatusLabel('unrecognized'), 'Status unavailable');
});

function moduleUrl(source) {
  return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
}

async function loadAction(path) {
  const stub = moduleUrl(`
    export const calls = [];
    export const outcomes = {};
    export async function requireUser() {
      calls.push('session');
      if (outcomes.session) throw outcomes.session;
    }
    export function refresh() { calls.push('refresh'); }
    export async function markNotificationRead(id) {
      calls.push(['mark', id]);
      if (outcomes.mark) throw outcomes.mark;
    }
    export async function markAllNotificationsRead() {
      calls.push('mark-all');
      if (outcomes.markAll) throw outcomes.markAll;
    }
    export async function getDocumentDownloadUrl(id) {
      calls.push(['document', id]);
      if (outcomes.documentError) throw outcomes.documentError;
      return outcomes.document;
    }
    // Give each test independent dependency state.
    export const instance = ${JSON.stringify(path)};
  `);
  const actions = ts
    .transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(
      /(["'])(next\/cache|@\/lib\/auth|@\/lib\/api\/client)\1/g,
      JSON.stringify(stub),
    );
  return { actions: await import(moduleUrl(actions)), stub: await import(stub) };
}

test('notification updates require a session and refresh only after API success', async () => {
  const { actions, stub } = await loadAction('../app/dashboard/notifications/actions.ts');
  stub.outcomes.mark = new Error('fixture failure');
  assert.deepEqual(await actions.markNotificationReadAction('notice-1'), { ok: false });
  assert.deepEqual(stub.calls, ['session', ['mark', 'notice-1']]);
  stub.calls.length = 0;

  assert.deepEqual(await actions.markAllNotificationsReadAction(), { ok: true });
  assert.deepEqual(stub.calls, ['session', 'mark-all', 'refresh']);
  stub.calls.length = 0;

  stub.outcomes.session = new Error('fixture redirect');
  await assert.rejects(actions.markAllNotificationsReadAction(), /fixture redirect/);
  assert.deepEqual(stub.calls, ['session']);
});

test('download action returns the API expiry and rejects unavailable or unsafe links', async () => {
  const { actions, stub } = await loadAction('../app/dashboard/documents/actions.ts');
  const expiry = 60;
  const validUrl = 'https://storage.example.invalid/statement?token=fixture';
  stub.outcomes.document = { url: validUrl, expires_in: expiry };
  assert.deepEqual(await actions.getSignedDownloadUrlAction('file-1'), {
    ok: true,
    url: validUrl,
    expiresIn: expiry,
  });
  assert.deepEqual(stub.calls, ['session', ['document', 'file-1']]);

  for (const document of [
    { url: 'javascript:void(0)', expires_in: expiry },
    { url: 'http://storage.example.invalid/statement', expires_in: expiry },
    { url: validUrl, expires_in: 0 },
    { url: validUrl, expires_in: expiry + 1 },
    { url: validUrl, expires_in: 3_000_000 },
    { url: validUrl },
  ]) {
    stub.outcomes.document = document;
    assert.equal((await actions.getSignedDownloadUrlAction('file-1')).ok, false);
  }
  stub.outcomes.documentError = new Error('fixture failure');
  assert.equal((await actions.getSignedDownloadUrlAction('file-1')).ok, false);
});

test('Capital coverage register contains every App page and route handler', () => {
  const app = new URL('../app/', import.meta.url);
  const inventory = readFileSync(
    new URL('../../../docs/product/CAPITAL_COVERAGE.md', import.meta.url),
    'utf8',
  );
  const sourceRoutes = readdirSync(app, { recursive: true })
    .filter((path) => /(?:^|\/)(?:page\.tsx|route\.ts)$/.test(path))
    .map(
      (path) =>
        `/${path
          .split('/')
          .slice(0, -1)
          .filter((piece) => !piece.startsWith('('))
          .join('/')}`,
    )
    .sort();
  const documentedRoutes = inventory
    .split('\n')
    .filter((line) => line.startsWith('| [`/'))
    .map((line) => line.split('`')[1])
    .sort();
  assert.deepEqual(documentedRoutes, sourceRoutes);
});
