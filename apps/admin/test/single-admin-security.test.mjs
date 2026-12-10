import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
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

// Allowlist values only: each NODE_ENV gets a fresh Node process that sets it
// before next.config.mjs is loaded, then calls the exported config for every
// Next.js phase. Request-level enforcement against the built server is in
// test/requests/production-server-action-origin.test.mjs (CI validate-admin).
const PHASES = [
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
  PHASE_EXPORT,
  PHASE_TEST,
  PHASE_INFO,
];
const NODE_ENVS = ["production", "development", "test", undefined];

function allowedOriginsByPhase(nodeEnv) {
  const env = { ...process.env };
  delete env.VERCEL_ENV;
  if (nodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = nodeEnv;
  const config = pathToFileURL(resolve(adminRoot, "next.config.mjs")).href;
  const script =
    `const { default: adminNextConfig } = await import(${JSON.stringify(config)});` +
    `const phases = ${JSON.stringify(PHASES)};` +
    "console.log(JSON.stringify(Object.fromEntries(phases.map((p) => " +
    "[p, adminNextConfig(p).experimental.serverActions.allowedOrigins]))));";
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: adminRoot, env });
  return JSON.parse(output.toString());
}

const byNodeEnv = new Map(NODE_ENVS.map((nodeEnv) => [nodeEnv, allowedOriginsByPhase(nodeEnv)]));

test("allowlist value: build, start, export, test and info phases list no extra server action origin under any NODE_ENV", () => {
  for (const [nodeEnv, byPhase] of byNodeEnv) {
    for (const phase of PHASES.filter((p) => p !== PHASE_DEVELOPMENT_SERVER)) {
      assert.deepEqual(byPhase[phase], [], `${phase} with NODE_ENV=${nodeEnv ?? "unset"}`);
    }
  }
});

test("allowlist value: only the next dev phase lists the local and Codespaces proxies, under any NODE_ENV", () => {
  for (const [nodeEnv, byPhase] of byNodeEnv) {
    assert.deepEqual(
      byPhase[PHASE_DEVELOPMENT_SERVER],
      ["localhost:3002", "*.app.github.dev"],
      `NODE_ENV=${nodeEnv ?? "unset"}`,
    );
  }
});

test("allowlist value: no Neptlium origin is listed in any phase", () => {
  assert.doesNotMatch(read("next.config.mjs"), /neptlium\.com/);
  for (const byPhase of byNodeEnv.values()) {
    for (const [phase, origins] of Object.entries(byPhase)) {
      for (const origin of origins) assert.doesNotMatch(origin, /neptlium/, `${phase} lists ${origin}`);
    }
  }
});
