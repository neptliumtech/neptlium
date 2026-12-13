// Request-level checks against the Admin production build (`next start`).
// Vercel Preview and Production deployments are built by the same `next build`
// phase, so their Origin policy is the one exercised here; Vercel edge routing
// and forwarded-host handling in front of a deployment are not.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import {
  ACTION_NOT_FOUND_HEADER,
  ORIGIN_REJECTED_LOG,
  OUTBOUND_BLOCKED_LOG,
  buildActionId,
  formActionPost,
  send,
  serverActionPost,
  startAdmin,
} from "./admin-server.mjs";

const ADMIN_HOST = "admin.neptlium.com";
const REJECTED_ORIGINS = [
  "https://app.neptlium.com",
  "https://proof-3002.app.github.dev",
  "http://localhost:3002",
  "https://neptlium.com",
  "https://api.neptlium.com",
  "https://admin.neptlium.com.attacker.example",
  "https://attacker.example",
  "null",
];
let admin;

before(async () => {
  admin = await startAdmin();
});

after(async () => {
  await admin?.stop();
});

// A redirect to Admin's /login: relative, or absolute on the Admin host or on
// this server's own loopback origin. Any other origin fails.
function assertLoginRedirect(response, label) {
  assert.equal(response.status, 307, label);
  const location = response.headers.location;
  assert.ok(location, `${label}: no Location header`);
  const loopback = `http://127.0.0.1:${admin.port}`;
  const target = new URL(location, loopback);
  assert.ok(
    [loopback, `https://${ADMIN_HOST}`].includes(target.origin),
    `${label}: redirect left Admin for ${target.origin}`,
  );
  assert.equal(target.pathname, "/login", label);
}

async function assertOriginAccepted(request) {
  const offset = admin.output().length;
  const response = await serverActionPost(admin.port, request);
  // Past the Origin check, Next.js looks the unknown action up and reports it missing.
  assert.equal(response.status, 404, `expected the Origin check to pass for ${request.origin}`);
  assert.equal(response.headers[ACTION_NOT_FOUND_HEADER], "1");
  assert.equal(await admin.logged(ORIGIN_REJECTED_LOG, offset, 250), false);
}

async function assertOriginRejected(post, request) {
  const offset = admin.output().length;
  const response = await post(admin.port, request);
  assert.equal(response.status, 500, `expected the Origin check to reject ${request.origin}`);
  assert.equal(response.headers[ACTION_NOT_FOUND_HEADER], undefined);
  assert.equal(await admin.logged(ORIGIN_REJECTED_LOG, offset), true, `no Origin rejection logged for ${request.origin}`);
}

test("fetch action posts with the Admin origin pass the Origin check (forwarded host and Host)", async () => {
  await assertOriginAccepted({ origin: `https://${ADMIN_HOST}`, forwardedHost: ADMIN_HOST });
  await assertOriginAccepted({ origin: `https://${ADMIN_HOST}`, host: ADMIN_HOST });
});

test("fetch action posts from the customer app, development proxies, other Neptlium hosts, lookalike and null origins are rejected", async () => {
  for (const origin of REJECTED_ORIGINS) {
    await assertOriginRejected(serverActionPost, { origin, forwardedHost: ADMIN_HOST });
  }
  await assertOriginRejected(serverActionPost, { origin: "https://app.neptlium.com", host: ADMIN_HOST });
});

test("form (multipart) action posts from the same origins are rejected", async () => {
  for (const origin of REJECTED_ORIGINS) {
    await assertOriginRejected(formActionPost, { origin, forwardedHost: ADMIN_HOST });
  }
});

test("signed-out requests to protected Admin routes redirect to /login", async () => {
  for (const path of ["/dashboard", "/dashboard/users", "/dashboard/withdrawals", "/dashboard/deposits", "/mfa/enroll"]) {
    const response = await send(admin.port, { path, headers: { "x-forwarded-host": ADMIN_HOST } });
    assertLoginRedirect(response, path);
  }
});

// A routing check: it shows the signed-out post is redirected and never reaches
// the API. It does not test how the API authorizes a role change.
test("a signed-out same-origin post of the compiled updateUserRole action redirects to /login without an API call", async () => {
  const actionId = buildActionId("updateUserRole", "dashboard/users/[id]/actions.ts");
  const response = await serverActionPost(admin.port, {
    path: "/dashboard/users/00000000-0000-4000-8000-000000000000",
    origin: `https://${ADMIN_HOST}`,
    forwardedHost: ADMIN_HOST,
    actionId,
  });
  assertLoginRedirect(response, "updateUserRole");
});

// The recorder sees requests to the configured API origin; the outbound guard
// refuses and logs any other non-loopback connection from the server process.
test("the server made no API request and attempted no non-loopback connection", () => {
  assert.deepEqual(admin.apiRequests, []);
  assert.equal(admin.output().includes(OUTBOUND_BLOCKED_LOG), false, admin.output());
});
