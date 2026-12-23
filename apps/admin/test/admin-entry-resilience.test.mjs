import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

const login = readFileSync(new URL("../app/(auth)/login/page.tsx", import.meta.url), "utf8");
const proxyUrl = new URL("../proxy.ts", import.meta.url);

test("Admin login defers configuration-dependent initialization to guarded submission", () => {
  assert.equal(login.match(/createSupabaseBrowserClient\(\)/g)?.length, 1);
  assert.match(login, /async function submit[\s\S]*?try\s*\{\s*const supabase = createSupabaseBrowserClient\(\)/);
  assert.match(login, /if \(!interactive \|\| submitting.current\) return/);
  assert.match(login, /if \(signInError \|\| !data\?\.session\)/);
  assert.match(login, /catch\s*\{\s*setError\("Sign-in is temporarily unavailable\. Please try again\."\);\s*\}\s*finally\s*\{\s*submitting.current = false;\s*setBusy\(false\)/);
});

test("Admin entry cannot submit credentials before hydration or with scripting disabled", () => {
  assert.match(login, /useSyncExternalStore\(subscribe, \(\) => true, \(\) => false\)/);
  assert.match(login, /<noscript>[\s\S]*?JavaScript is required[\s\S]*?<\/noscript>/);
  assert.match(login, /<form[^>]*method="post"[^>]*onSubmit=\{submit\}/);
  const controls = login.match(/<(?:input|button)\b[^>]*>/g);
  assert.equal(controls.length, 3);
  for (const control of controls) {
    assert.match(control, /disabled=\{!interactive \|\| busy\}/);
    assert.doesNotMatch(control, /\bname=/);
  }
});

// Execute the real proxy source with isolated network-free framework/auth doubles.
const fakeNext = "data:text/javascript," + encodeURIComponent(`
export class NextResponse extends Response {
  cookies = { values: [], getAll() { return this.values; }, set(value) { this.values.push(value); } };
  static redirect(url) { return new NextResponse(null, { status: 307, headers: { location: String(url) } }); }
}`);
const fakeAuth = "data:text/javascript," + encodeURIComponent(`
export const refreshSupabaseSession = (request) => globalThis.__adminEntryRefresh(request);
`);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === proxyUrl.href) {
      if (specifier === "next/server") return { url: fakeNext, shortCircuit: true };
      if (specifier === "@neptlium/lib/supabase/proxy") return { url: fakeAuth, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: proxy } = await import(proxyUrl.href);
hooks.deregister();
const { NextResponse } = await import(fakeNext);
function request(path) {
  const url = new URL(path, "https://admin.example.invalid");
  url.clone = () => new URL(url);
  return { nextUrl: url };
}

test("proxy exceptions fail closed without exposing provider or configuration details", async () => {
  globalThis.__adminEntryRefresh = async () => { throw new Error("synthetic private failure"); };
  for (const route of ["/login", "/dashboard", "/dashboard/users", "/mfa/enroll"]) {
    const result = await proxy(request(route));
    assert.equal(result.status, 503);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.doesNotMatch(await result.text(), /synthetic private failure/);
    assert.equal(result.headers.get("location"), null);
  }
});

test("anonymous dashboard and MFA requests redirect to login and retain refreshed cookies", async () => {
  const response = new NextResponse(null);
  response.cookies.set({ name: "synthetic-refresh", value: "fixture" });
  globalThis.__adminEntryRefresh = async () => ({ response, user: null });
  for (const route of ["/dashboard?next=fixture", "/dashboard/users", "/mfa/challenge"]) {
    const result = await proxy(request(route));
    assert.equal(result.status, 307);
    assert.equal(result.headers.get("location"), "https://admin.example.invalid/login");
    assert.deepEqual(result.cookies.getAll(), response.cookies.getAll());
  }
  assert.equal(await proxy(request("/login")), response);
});

test("a verified user can recover at login without a proxy redirect loop", async () => {
  const response = new NextResponse(null);
  globalThis.__adminEntryRefresh = async () => ({ response, user: { id: "synthetic-user" } });
  assert.equal(await proxy(request("/login")), response);
  // Proxy never grants dashboard authority; the existing downstream guard still applies.
  assert.equal(await proxy(request("/dashboard")), response);
});
