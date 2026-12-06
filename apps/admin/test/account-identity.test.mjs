import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const layout = readFileSync(join(root, "app/(admin)/layout.tsx"), "utf8");
const topbar = readFileSync(join(root, "components/admin/AdminTopbar.tsx"), "utf8");

test("an empty profile name never hides the signed-in account email", () => {
  assert.match(layout, /const present = \(value: string \| null \| undefined\) => value\?\.trim\(\) \|\| null;/);
  assert.match(
    layout,
    /present\(context\?\.displayName\) \?\? present\(context\?\.fullName\) \?\? present\(user\.email\)/,
  );
  assert.doesNotMatch(layout, /context\?\.fullName \?\? user\.email/);
  assert.match(topbar, /displayName\?\.trim\(\) \|\| user\.email\?\.trim\(\) \|\| "Admin"/);
});
