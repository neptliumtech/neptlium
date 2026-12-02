import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const page = readFileSync(join(root, "app/(admin)/dashboard/page.tsx"), "utf8");
const data = readFileSync(join(root, "lib/data/overview.ts"), "utf8");

test("executive overview reads the governed admin API only", () => {
  assert.match(data, /adminApiRequest/);
  assert.match(data, /\/v1\/admin\/overview/);
  assert.match(page, /getExecutiveOverview/);
  for (const source of [page, data]) {
    assert.doesNotMatch(source, /createSupabase/);
    assert.doesNotMatch(source, /\.from\s*\(/);
    assert.doesNotMatch(source, /\.rpc\s*\(/);
    assert.doesNotMatch(source, /service.role/i);
  }
});

test("executive overview contains no hard-coded production URLs and does not probe from the browser or page", () => {
  for (const source of [page, data]) {
    assert.doesNotMatch(source, /https?:\/\//);
    assert.doesNotMatch(source, /neptlium\.com/);
    assert.doesNotMatch(source, /\bfetch\s*\(/);
  }
});

test("executive overview renders every panel with an independent unavailable / not configured state", () => {
  for (const panel of ["product_health", "approvals", "engineering", "deployments", "recent_events"]) {
    assert.match(page, new RegExp(`panel=\\{panels\\.${panel}\\}`), `${panel} must render through Panel`);
  }
  assert.match(page, /PanelUnavailable/);
  assert.match(page, /unavailable:\s*\{\s*label:\s*"Unavailable"/);
  assert.match(page, /not_configured:\s*\{\s*label:\s*"Not configured"/);
  // A failed overview request degrades every panel to unavailable instead of failing the page.
  assert.match(data, /catch \(error\)/);
  assert.match(data, /product_health: unavailable\(reason\)/);
  assert.match(data, /recent_events: unavailable\(reason\)/);
  assert.match(data, /invalid_response/);
});

test("executive overview preserves operator truth distinctions", () => {
  assert.match(page, /reachability only/);
  assert.match(page, /not proof of application readiness/);
  assert.match(page, /not approved, submitted, settled or reconciled/);
  assert.match(page, /"Unknown"/, "unknown queue counts are not shown as zero");
  assert.match(page, /Stale/);
  assert.doesNotMatch(page, /mock|fixture|sample data/i);
});
