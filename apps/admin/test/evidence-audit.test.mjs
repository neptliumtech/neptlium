import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const page = readFileSync(join(root, "app/(admin)/dashboard/audit/page.tsx"), "utf8");
const data = readFileSync(join(root, "lib/data/audit.ts"), "utf8");
const navigation = readFileSync(join(root, "components/navigation/adminNav.tsx"), "utf8");

test("Evidence and Audit workspace reads canonical platform audit events through the API", () => {
  assert.match(page, /requireAdminUser/);
  assert.match(page, /getPlatformAuditEvents/);
  assert.match(page, /No audit events recorded/);
  assert.match(page, /No audit events match these filters/);
  assert.match(page, /name="event_type"/);
  assert.match(page, /name="resource_type"/);
  assert.match(page, /aria-label="Audit pagination"/);
  assert.match(page, /page: page - 1, eventType, resourceType, asOf/);
  assert.match(data, /query.set\("as_of", params.asOf\)/);
  assert.match(data, /adminApiRequest/);
  assert.match(data, /\/v1\/admin\/audit\/events/);
  assert.doesNotMatch(page, /createSupabaseAdminClient|service_role|\.from\s*\(/);
  assert.match(navigation, /Evidence & Audit/);
  assert.match(navigation, /\/dashboard\/audit/);
});
