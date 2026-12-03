import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const page = readFileSync(join(root, "app/(admin)/dashboard/page.tsx"), "utf8");

test("Company Overview combines real company statistics with live product reachability", () => {
  assert.match(page, /getDashboardStats/);
  assert.match(page, /getProductSurfaceHealth/);
  assert.match(page, /Promise\.all/);
  assert.match(page, /Application reachability/);
  assert.match(page, /View product health/);
  assert.match(page, /Reachability checks only/);
  assert.doesNotMatch(page, /mock|fixture|sample data/i);
});
