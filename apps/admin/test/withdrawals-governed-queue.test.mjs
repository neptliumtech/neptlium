import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const read = (path) => readFileSync(join(root, path), "utf8");
const data = read("lib/data/withdrawals.ts");
const page = read("app/(admin)/dashboard/withdrawals/page.tsx");
const actions = read("app/(admin)/dashboard/withdrawals/actions.ts");
const approve = read("app/(admin)/dashboard/withdrawals/ApproveGovernedWithdrawal.tsx");

test("withdrawal approval queue reads governed transfer executions, not legacy wallet transactions", () => {
  assert.match(data, /`\/v1\/admin\/withdrawals\/pending\/canonical\?\$\{query\}`/);
  assert.doesNotMatch(data, /["`]\/v1\/admin\/withdrawals\/pending["`?]/);
  assert.match(data, /GOVERNED_APPROVABLE_STATE\s*=\s*"pending_approval"/);
  assert.match(page, /getGovernedPendingWithdrawals\(\{ page: governedPage \}\)/);
  assert.match(page, /param="governedPage"/);
  assert.doesNotMatch(page, /getPendingWithdrawals/);
});

test("approve is offered only for governed rows pending approval", () => {
  assert.match(page, /row\.state === GOVERNED_APPROVABLE_STATE \?/);
  assert.match(page, /<ApproveGovernedWithdrawal[\s\S]*transferExecutionId=\{row\.id\}/);
  assert.equal(page.match(/<ApproveGovernedWithdrawal/g)?.length, 1);
  assert.doesNotMatch(page, /approveWithdrawal\(/);
  assert.match(approve, /approveWithdrawal\(transferExecutionId\)/);
  assert.match(approve, /setError\(result\.error\)/);
});

test("approval copy never implies submission or settlement", () => {
  assert.match(page, /Approval does not submit to a provider or confirm settlement/);
  assert.doesNotMatch(page, /\b(?:Submit|Settle|Execute)\b/);
  assert.doesNotMatch(actions, /status:\s*["'](?:approved|completed|settled)["']/);
});

test("approval action rejects non-governed identifiers before calling apps/api", () => {
  const guard = actions.indexOf("GOVERNED_TRANSFER_ID.test(id)");
  const request = actions.indexOf("adminApiRequest(`/v1/admin/withdrawals/${encodeURIComponent(id)}/approve`");
  assert.notEqual(guard, -1);
  assert.notEqual(request, -1);
  assert.ok(guard < request);
});

test("governed amounts are atomic units shown as provided, never formatted as dollars", () => {
  assert.match(page, /amount_atomic/);
  assert.match(page, /atomic units/i);
  assert.match(page, /Number\.isSafeInteger/);
  assert.match(page, /'Unavailable'/);
  assert.doesNotMatch(page, /\$\$\{/);
  assert.doesNotMatch(page, /totalAmount/);
  assert.doesNotMatch(page, /minimumFractionDigits/);
});

test("legacy withdrawal history is labelled read-only and offers no actions", () => {
  assert.match(page, /Legacy activity \(read-only, not governed\)/);
  const legacyStart = page.indexOf("Legacy activity (read-only, not governed)");
  const legacySection = page.slice(legacyStart);
  assert.doesNotMatch(legacySection, /ApproveGovernedWithdrawal|ConfirmDialog|approveWithdrawal|rejectWithdrawal|<Button/);
  assert.match(data, /getLegacyWithdrawalHistory/);
});
