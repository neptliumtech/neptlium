import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const page = readFileSync(join(root, "app/(admin)/dashboard/products/page.tsx"), "utf8");
const data = readFileSync(join(root, "lib/data/products.ts"), "utf8");
const navigation = readFileSync(join(root, "components/navigation/adminNav.tsx"), "utf8");

test("Product Health workspace displays actual reachability data and states its limits", () => {
  assert.match(page, /getProductSurfaceHealth/);
  assert.match(page, /HTTP reachability only/);
  assert.match(page, /application readiness/);
  assert.match(data, /adminApiRequest/);
  assert.match(data, /\/v1\/admin\/one\/product-health/);
  assert.match(navigation, /Product Health/);
  assert.match(navigation, /\/dashboard\/products/);
  assert.doesNotMatch(page, /mock|fixture|sample data/i);
});
