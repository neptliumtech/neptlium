import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const page = readFileSync(join(root, "app/(admin)/dashboard/approvals/page.tsx"), "utf8");
const navigation = readFileSync(join(root, "components/navigation/adminNav.tsx"), "utf8");

test("Approval Centre aggregates real governed withdrawal and allocation queues", () => {
  assert.match(page, /requireAdminUser/);
  assert.match(page, /getPendingWithdrawals/);
  assert.match(page, /getPendingAllocations/);
  assert.match(page, /row\.governed/);
  assert.match(page, /not marked as governed/);
  assert.match(page, /Open queue/);
  assert.match(page, /not a new source of financial authority/);
  assert.match(navigation, /Approval Centre/);
  assert.match(navigation, /\/dashboard\/approvals/);
  assert.doesNotMatch(page, /ConfirmDialog|approveWithdrawal|approveAllocation|executeAllocation/);
});
