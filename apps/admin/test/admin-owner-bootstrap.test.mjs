import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const page = readFileSync(join(root, "app/(auth)/owner-setup/page.tsx"), "utf8");
const action = readFileSync(join(root, "app/(auth)/owner-setup/actions.ts"), "utf8");
const api = readFileSync(join(root, "../api/src/admin-routes.ts"), "utf8");

test("primary owner bootstrap requires verified identity, AAL2 and explicit owner attestation", () => {
  assert.match(page, /neptlium@gmail\.com/);
  assert.match(page, /currentLevel !== "aal2"/);
  assert.match(page, /confirmOwner/);
  assert.match(action, /confirmOwner/);
  assert.match(action, /\/v1\/admin\/bootstrap\/primary-owner/);
  assert.match(api, /emailConfirmedAt/);
  assert.match(api, /assuranceLevel !== 'aal2'/);
  assert.match(api, /PRIMARY_OWNER_EMAIL/);
  assert.match(api, /countSuperAdmins/);
  assert.match(api, /provisionPrimaryOwner/);
  assert.match(api, /provisioning_started/);
  assert.match(api, /provisioned/);
  assert.match(api, /revokePrimaryOwner/);
  assert.doesNotMatch(api, /context\.body\.user_id/);
});
