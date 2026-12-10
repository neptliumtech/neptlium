// Starts the real Admin production server (`next start` on the built output)
// and sends raw HTTP requests to it, so request-level checks exercise the
// pinned Next.js Origin check, the Admin proxy and the Admin routes rather than
// configuration values alone.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const adminRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const nextBin = createRequire(resolve(adminRoot, "package.json")).resolve("next/dist/bin/next");

// Not a real action: requests carrying it pass or fail the Origin check before
// Next.js looks the action up, and an accepted one ends as "action not found".
export const UNKNOWN_ACTION_ID = "7f".repeat(21);
export const ACTION_NOT_FOUND_HEADER = "x-nextjs-action-not-found";
export const ORIGIN_REJECTED_LOG = "does not match `origin` header";

const PUBLIC_PLACEHOLDERS = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "ci-public-placeholder",
  NEXT_PUBLIC_SITE_URL: "https://admin.neptlium.com",
  NEPTLIUM_API_URL: "https://api.neptlium.com",
};

function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

const delay = (ms) => new Promise((done) => setTimeout(done, ms));

export function send(port, { method = "GET", path = "/", headers = {}, body } = {}) {
  return new Promise((resolveResponse, reject) => {
    const req = request({ host: "127.0.0.1", port, method, path, headers }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () =>
        resolveResponse({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }),
      );
    });
    req.setTimeout(60_000, () => req.destroy(new Error(`${method} ${path} timed out`)));
    req.on("error", reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

// A fetch-style server action POST, as the Next.js client router sends it.
export function serverActionPost(port, { path = "/login", origin, host, forwardedHost, actionId = UNKNOWN_ACTION_ID }) {
  const headers = {
    accept: "text/x-component",
    "content-type": "text/plain;charset=UTF-8",
    "next-action": actionId,
  };
  if (origin !== undefined) headers.origin = origin;
  if (host !== undefined) headers.host = host;
  if (forwardedHost !== undefined) {
    headers["x-forwarded-host"] = forwardedHost;
    headers["x-forwarded-proto"] = "https";
  }
  return send(port, { method: "POST", path, headers, body: "[]" });
}

export async function startAdmin() {
  if (!existsSync(resolve(adminRoot, ".next/BUILD_ID"))) {
    throw new Error("No Admin production build: run `pnpm --filter @neptlium/admin build` first.");
  }
  const port = await freePort();
  const env = { ...PUBLIC_PLACEHOLDERS, ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
  delete env.VERCEL_ENV;
  delete env.NODE_ENV; // `next start` sets production.
  const child = spawn(process.execPath, [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: adminRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  let exited = false;
  child.once("exit", () => (exited = true));

  const deadline = Date.now() + 120_000;
  for (;;) {
    if (exited) throw new Error(`next start exited early:\n${output}`);
    try {
      await send(port, { path: "/login" });
      break;
    } catch {
      if (Date.now() > deadline) {
        child.kill("SIGKILL");
        throw new Error(`next start did not become ready:\n${output}`);
      }
      await delay(250);
    }
  }

  return {
    port,
    output: () => output,
    // Waits until `text` has been logged after `offset`, or gives up.
    async logged(text, offset, timeoutMs = 3_000) {
      const until = Date.now() + timeoutMs;
      while (!output.slice(offset).includes(text)) {
        if (Date.now() > until) return false;
        await delay(50);
      }
      return true;
    },
    stop() {
      if (exited) return Promise.resolve();
      return new Promise((done) => {
        child.once("exit", done);
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 5_000).unref();
      });
    },
  };
}

// Server action IDs compiled into the production build for one Admin page.
export function buildActionIds(pagePattern) {
  const manifest = JSON.parse(
    readFileSync(resolve(adminRoot, ".next/server/server-reference-manifest.json"), "utf8"),
  );
  return Object.entries(manifest.node ?? {})
    .filter(([, entry]) => Object.keys(entry.workers ?? {}).some((worker) => pagePattern.test(worker)))
    .map(([id]) => id);
}
