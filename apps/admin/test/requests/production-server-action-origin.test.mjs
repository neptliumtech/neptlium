// Request-level checks against the Admin production build (`next start`).
// Vercel Preview and Production deployments are built by the same `next build`
// phase, so their Origin policy is the one exercised here; Vercel edge routing
// in front of the deployment is not.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import {
  ACTION_NOT_FOUND_HEADER,
  ORIGIN_REJECTED_LOG,
  buildActionIds,
  send,
  serverActionPost,
  startAdmin,
  UNKNOWN_ACTION_ID,
} from "./admin-server.mjs";

const ADMIN_HOST = "admin.neptlium.com";
let admin;

before(async () => {
  admin = await startAdmin();
});

after(async () => {
  await admin?.stop();
});

async function assertOriginAccepted(request) {
  const offset = admin.output().length;
  const response = await serverActionPost(admin.port, request);
  // Past the Origin check, Next.js looks the unknown action up and reports it missing.
  assert.equal(response.status, 404, `expected the Origin check to pass for ${request.origin}`);
  assert.equal(response.headers[ACTION_NOT_FOUND_HEADER], "1");
  assert.equal(await admin.logged(ORIGIN_REJECTED_LOG, offset, 250), false);
}

async function assertOriginRejected(request) {
  const offset = admin.output().length;
  const response = await serverActionPost(admin.port, request);
  assert.equal(response.status, 500, `expected the Origin check to reject ${request.origin}`);
  assert.equal(response.headers[ACTION_NOT_FOUND_HEADER], undefined);
  assert.equal(await admin.logged(ORIGIN_REJECTED_LOG, offset), true);
}

test("same-origin server action requests pass the Origin check (forwarded host and Host)", async () => {
  await assertOriginAccepted({ origin: `https://${ADMIN_HOST}`, forwardedHost: ADMIN_HOST });
  await assertOriginAccepted({ origin: `https://${ADMIN_HOST}`, host: ADMIN_HOST });
});

test("the customer app origin is rejected for admin server actions", async () => {
  await assertOriginRejected({ origin: "https://app.neptlium.com", forwardedHost: ADMIN_HOST });
  await assertOriginRejected({ origin: "https://app.neptlium.com", host: ADMIN_HOST });
});

test("development proxy origins are rejected by the production server", async () => {
  await assertOriginRejected({ origin: "https://proof-3002.app.github.dev", forwardedHost: ADMIN_HOST });
  await assertOriginRejected({ origin: "http://localhost:3002", forwardedHost: ADMIN_HOST });
});

test("other Neptlium, lookalike and opaque origins are rejected", async () => {
  for (const origin of [
    "https://neptlium.com",
    "https://api.neptlium.com",
    "https://admin.neptlium.com.attacker.example",
    "https://attacker.example",
    "null",
  ]) {
    await assertOriginRejected({ origin, forwardedHost: ADMIN_HOST });
  }
});

test("a cross-origin form (multipart) server action post is rejected", async () => {
  const boundary = "neptliumAdminOriginCheck";
  const body =
    `--${boundary}\r\nContent-Disposition: form-data; name="$ACTION_ID_${UNKNOWN_ACTION_ID}"\r\n\r\n\r\n` +
    `--${boundary}--\r\n`;
  const offset = admin.output().length;
  const response = await send(admin.port, {
    method: "POST",
    path: "/login",
    headers: {
      origin: "https://app.neptlium.com",
      "x-forwarded-host": ADMIN_HOST,
      "x-forwarded-proto": "https",
      "content-type": `multipart/form-data; boundary=${boundary}`,
    },
    body,
  });
  assert.equal(response.status, 500);
  assert.equal(await admin.logged(ORIGIN_REJECTED_LOG, offset), true);
});

test("signed-out requests to protected Admin routes redirect to /login", async () => {
  for (const path of ["/dashboard", "/dashboard/users", "/dashboard/withdrawals", "/dashboard/deposits", "/mfa/enroll"]) {
    const response = await send(admin.port, { path, headers: { "x-forwarded-host": ADMIN_HOST } });
    assert.equal(response.status, 307, path);
    assert.equal(new URL(response.headers.location, `https://${ADMIN_HOST}`).pathname, "/login", path);
  }
});

test("a signed-out same-origin call to a real role-change action is redirected before it runs", async () => {
  const roleActions = buildActionIds(/dashboard\/users\/\[id\]\/page$/);
  assert.ok(roleActions.length > 0, "the user detail page compiles server actions");
  for (const actionId of roleActions) {
    const response = await serverActionPost(admin.port, {
      path: "/dashboard/users/00000000-0000-4000-8000-000000000000",
      origin: `https://${ADMIN_HOST}`,
      forwardedHost: ADMIN_HOST,
      actionId,
    });
    assert.equal(response.status, 307, actionId);
    assert.equal(new URL(response.headers.location, `https://${ADMIN_HOST}`).pathname, "/login", actionId);
  }
});
