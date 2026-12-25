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
  for (const panel of ["product_health", "approvals", "provider_ingress", "engineering", "deployments", "recent_events"]) {
    assert.match(page, new RegExp(`panel=\\{panels\\.${panel}\\}`), `${panel} must render through Panel`);
  }
  assert.match(page, /PanelUnavailable/);
  assert.match(page, /unavailable:\s*\{\s*label:\s*"Unavailable"/);
  assert.match(page, /not_configured:\s*\{\s*label:\s*"Not configured"/);
  // A failed overview request degrades every panel to unavailable instead of failing the page.
  assert.match(data, /catch \(error\)/);
  assert.match(data, /product_health: unavailable\(reason\)/);
  assert.match(data, /recent_events: unavailable\(reason\)/);
  assert.match(data, /provider_ingress: unavailable\(reason\)/);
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

test("provider ingress shows verified inbox state, never configuration presence as readiness", () => {
  const start = page.indexOf("const INGRESS_PROVIDERS");
  const end = page.indexOf("function reasonLabel");
  const ingressMeta = page.slice(start, end);
  const ingressView = page.slice(page.indexOf("function countLabel"), page.indexOf("function RecentEvents"));
  assert.ok(start !== -1 && end > start && ingressView.length > 0);
  // Empty inbox is its own explicit state, distinct from Unavailable and from a success tone.
  assert.match(ingressMeta, /no_deliveries:\s*\{\s*label:\s*"No deliveries recorded",\s*tone:\s*"neutral"/);
  assert.match(ingressView, /No \{name\} webhook deliveries have been recorded/);
  assert.match(ingressView, /PANEL_STATE\.unavailable/);
  // Attention reuses existing tones: dead letters as danger, a stale backlog as warning.
  assert.match(ingressMeta, /dead_letters:\s*\{\s*tone:\s*"danger"/);
  assert.match(ingressMeta, /stale_backlog:\s*\{\s*tone:\s*"warning"/);
  assert.match(ingressView, /older than \$\{thresholdMinutes\} min/);
  for (const section of [ingressMeta, ingressView]) {
    assert.doesNotMatch(section, /"success"/, "inbox evidence is never upgraded to a success tone");
    assert.doesNotMatch(section, /\b(connected|healthy|operational|live capability)\b/i);
  }
  // Unknown counts and timestamps render as Unknown, never as zero or "None".
  assert.match(ingressView, /value === null \? "Unknown"/);
  assert.match(ingressView, /unknown\.includes\(field\)\) return "Unknown"/);
  assert.match(ingressView, /not settlement, ledger posting or reconciliation/);
  assert.match(ingressView, /Provider configuration is not shown and is not evidence that deliveries arrive/);
  // The data layer validates the ingress shape and never renders untrusted data.
  assert.match(data, /normalizeProviderIngress\(panels\.provider_ingress\)/);
  assert.match(data, /providers\.every\(isProviderIngressSummary\)/);
  const ingressContract = data.slice(data.indexOf("export type WebhookProcessingState"), data.indexOf("export interface ExecutiveOverview"));
  assert.ok(ingressContract.length > 0);
  for (const forbidden of ["payload", "provider_event_id", "last_error_code", "customer"])
    assert.doesNotMatch(ingressContract + ingressView, new RegExp(forbidden), `${forbidden} must not reach the provider ingress panel`);
});
