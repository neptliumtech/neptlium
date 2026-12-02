import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const login = readFileSync(join(root, "app/(auth)/login/page.tsx"), "utf8");
const enrollment = readFileSync(join(root, "app/(auth)/mfa/enroll/page.tsx"), "utf8");
const challenge = readFileSync(join(root, "app/(auth)/mfa/challenge/page.tsx"), "utf8");
const guard = readFileSync(join(root, "lib/auth/guards.ts"), "utf8");
const session = readFileSync(join(root, "lib/auth/session.ts"), "utf8");
const proxy = readFileSync(join(root, "proxy.ts"), "utf8");

test("Admin sign-in routes users through the Supabase Authenticator Assurance Level flow", () => {
  assert.match(login, /getAuthenticatorAssuranceLevel/);
  assert.match(login, /\/mfa\/challenge/);
  assert.match(login, /\/mfa\/enroll/);
});

test("Admin dashboard guard requires AAL2 before role authorization", () => {
  assert.match(session, /createSupabaseServerClient/);
  assert.match(session, /mfa\.getAuthenticatorAssuranceLevel/);
  assert.match(guard, /currentLevel !== "aal2"/);
  assert.match(guard, /nextLevel !== "aal2"/);
  assert.match(guard, /redirect\("\/mfa\/challenge"\)/);
  assert.match(guard, /redirect\("\/mfa\/enroll"\)/);
  assert.ok(guard.indexOf('redirect("/mfa/enroll")') < guard.indexOf("getCurrentAdminRole("));
  assert.match(proxy, /startsWith\('\/mfa\/'\)/);
});

test("Admin TOTP enrollment requires a successful challenge and AAL2 before continuing", () => {
  assert.match(enrollment, /createSupabaseBrowserClient/);
  assert.match(enrollment, /mfa\.enroll/);
  assert.match(enrollment, /factorType: "totp"/);
  assert.match(enrollment, /mfa\.challenge/);
  assert.match(enrollment, /mfa\.verify/);
  assert.match(enrollment, /currentLevel !== "aal2"/);
  assert.doesNotMatch(enrollment, /localStorage|sessionStorage|console\.log/);
});

test("Admin TOTP challenge requires a verified factor and AAL2 before continuing", () => {
  assert.match(challenge, /createSupabaseBrowserClient/);
  assert.match(challenge, /mfa\.listFactors/);
  assert.match(challenge, /status === "verified"/);
  assert.match(challenge, /mfa\.challenge/);
  assert.match(challenge, /mfa\.verify/);
  assert.match(challenge, /currentLevel !== "aal2"/);
  assert.doesNotMatch(challenge, /localStorage|sessionStorage|console\.log/);
});

test("MFA flow never grants administrative authority or provisions roles", () => {
  for (const source of [login, enrollment, challenge, guard, session]) {
    assert.doesNotMatch(source, /@gmail\.com|owner-setup|bootstrap|user_roles/i);
    assert.doesNotMatch(source, /createSupabaseAdminClient|service_role|SERVICE_ROLE/);
  }
  for (const source of [login, enrollment, challenge]) {
    assert.doesNotMatch(source, /super_admin|adminApiRequest/);
  }
});
