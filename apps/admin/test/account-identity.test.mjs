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

test("the always-dark admin chrome uses canonical dark-environment text tokens", () => {
  const css = readFileSync(join(root, "app/global.css"), "utf8");
  const shell = readFileSync(join(root, "components/admin/AdminShell.tsx"), "utf8");
  const chrome = css.match(/\.admin-chrome \{([^}]*)\}/)?.[1] ?? "";
  assert.match(chrome, /--color-text-primary: var\(--n-warm-white\);/);
  assert.match(chrome, /--color-text-muted: var\(--n-secondary\);/);
  // The active nav item (bg surface-1) and neutral Badge (bg surface-3) sit inside the chrome,
  // so their surfaces must flip with the text or light text lands on a light fill.
  assert.match(chrome, /--color-surface-1: var\(--n-surface\);/);
  assert.match(chrome, /--color-surface-3: var\(--n-surface-raised\);/);
  assert.doesNotMatch(chrome, /#[0-9a-f]{3,8}\b/i, "chrome reuses canonical primitives, no new hex values");
  assert.match(shell, /<aside className="admin-chrome [^"]*bg-\[#030508\]/);
  assert.match(shell, /<header className="admin-chrome [^"]*bg-topnav/);
});
