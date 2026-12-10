import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_EXPORT,
  PHASE_INFO,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
  PHASE_TEST,
} from "next/constants.js";

const here = dirname(fileURLToPath(import.meta.url));
const adminRoot = resolve(here, "..");
const repoRoot = resolve(adminRoot, "../..");
const read = (path) => readFileSync(resolve(adminRoot, path), "utf8");

const authorization = read("lib/auth/authorization.ts");
const guards = read("lib/auth/guards.ts");
const login = read("app/(auth)/login/page.tsx");
const session = read("lib/auth/session.ts");
const roleActions = read("app/(admin)/dashboard/users/[id]/actions.ts");
const picker = read("components/admin/UserRolePicker.tsx");
const migration = readFileSync(
  resolve(repoRoot, "supabase/migrations/20260812115731_single_general_platform_admin.sql"),
  "utf8",
);

test("only super_admin satisfies General Platform Administrator authorization", () => {
  assert.match(authorization, /GENERAL_PLATFORM_ADMIN_ROLE\s*=\s*"super_admin"/);
  assert.match(authorization, /return role === GENERAL_PLATFORM_ADMIN_ROLE/);
  assert.doesNotMatch(guards, /hasRole\s*\(/);
  assert.match(guards, /isGeneralPlatformAdminRole\(role\)/);
});

test("admin, manager and ordinary roles cannot satisfy apps/admin authorization", () => {
  assert.match(authorization, /DELEGABLE_ROLES\s*=\s*\["user", "operator", "analyst", "manager"\]/);
  assert.doesNotMatch(authorization, /DELEGABLE_ROLES[^\n]*"admin"/);
  assert.doesNotMatch(authorization, /DELEGABLE_ROLES[^\n]*"super_admin"/);
});

test("unauthenticated users are redirected before role authorization", () => {
  assert.match(guards, /if \(!user\) redirect\("\/login"\)/);
  assert.match(guards, /redirect\("\/unauthorized"\)/);
});

test("successful Supabase authentication still requires API-backed admin authorization", () => {
  assert.match(login, /createSupabaseBrowserClient/);
  assert.match(login, /signInWithPassword/);
  assert.doesNotMatch(login, /SignUp/);
  assert.match(session, /adminApiRequest/);
  assert.match(session, /"\/v1\/admin\/session"/);
  assert.doesNotMatch(login, /createSupabaseAdminClient/);
});

test("admin delegation is disabled in server actions and UI", () => {
  assert.match(roleActions, /DELEGABLE_ROLES\.includes\(newRole\)/);
  assert.match(roleActions, /adminApiRequest\(/);
  assert.doesNotMatch(roleActions, /createSupabaseAdminClient/);
  assert.match(picker, /DELEGABLE_ROLES\.map/);
  assert.match(picker, /currentRole === "super_admin"/);
  assert.doesNotMatch(picker, /\["user", "operator", "analyst", "manager", "admin", "super_admin"\]/);
});

test("database migration rejects a second super_admin", () => {
  assert.match(migration, /count\(\*\).*role = 'super_admin'/s);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS user_roles_single_super_admin_idx/);
  assert.match(migration, /WHERE role = 'super_admin'/);
});

// Allowlist values only: these call the exported config for each Next.js phase.
// Request-level enforcement against the built server is in
// test/requests/production-server-action-origin.test.mjs (CI validate-admin).
async function loadAdminNextConfig() {
  const previous = process.env.VERCEL_ENV;
  delete process.env.VERCEL_ENV;
  try {
    return await import(new URL("../next.config.mjs", import.meta.url).href);
  } finally {
    if (previous === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previous;
  }
}

function allowedOriginsUnder(adminNextConfig, phase, nodeEnv) {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = nodeEnv;
  try {
    return adminNextConfig(phase).experimental.serverActions.allowedOrigins;
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
}

const NODE_ENVS = ["production", "development", "test"];

test("allowlist value: build, start, export and test phases list no extra server action origin under any NODE_ENV", async () => {
  const { default: adminNextConfig } = await loadAdminNextConfig();
  for (const phase of [PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER, PHASE_EXPORT, PHASE_TEST, PHASE_INFO]) {
    for (const nodeEnv of NODE_ENVS) {
      assert.deepEqual(allowedOriginsUnder(adminNextConfig, phase, nodeEnv), [], `${phase} with NODE_ENV=${nodeEnv}`);
    }
  }
});

test("allowlist value: only the next dev phase lists the local and Codespaces proxies", async () => {
  const { default: adminNextConfig } = await loadAdminNextConfig();
  for (const nodeEnv of NODE_ENVS) {
    assert.deepEqual(allowedOriginsUnder(adminNextConfig, PHASE_DEVELOPMENT_SERVER, nodeEnv), [
      "localhost:3002",
      "*.app.github.dev",
    ]);
  }
});

test("allowlist value: no Neptlium origin is listed in any phase", async () => {
  const { default: adminNextConfig } = await loadAdminNextConfig();
  assert.doesNotMatch(read("next.config.mjs"), /neptlium\.com/);
  for (const phase of [PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER]) {
    for (const origin of adminNextConfig(phase).experimental.serverActions.allowedOrigins) {
      assert.doesNotMatch(origin, /neptlium/, `${phase} lists ${origin}`);
    }
  }
});
