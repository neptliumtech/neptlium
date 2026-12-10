// Starts the real Admin production server (`next start` on the built output)
// and sends raw HTTP requests to it, so request-level checks exercise the
// pinned Next.js Origin check, the Admin proxy and the Admin routes rather than
// configuration values alone.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createServer as createHttpServer, request } from "node:http";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const adminRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const nextBin = createRequire(resolve(adminRoot, "package.json")).resolve("next/dist/bin/next");

// Not a real action: requests carrying it pass or fail the Origin check before
// Next.js looks the action up, and an accepted one ends as "action not found".
export const UNKNOWN_ACTION_ID = "7f".repeat(21);
export const ACTION_NOT_FOUND_HEADER = "x-nextjs-action-not-found";
export const ORIGIN_REJECTED_LOG = "does not match `origin` header";

// Hosted Supabase projects. A build that inlines either is not a test build.
const LIVE_SUPABASE_REFS = ["udghxwlhztwxvkjaefjh", "ntbaoylcrwkowqqvzkno"];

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

// A form (multipart) server action POST, as a plain HTML form submits it.
export function formActionPost(port, { path = "/login", origin, forwardedHost, actionId = UNKNOWN_ACTION_ID }) {
  const boundary = "neptliumAdminOriginCheck";
  const body =
    `--${boundary}\r\nContent-Disposition: form-data; name="$ACTION_ID_${actionId}"\r\n\r\n\r\n` +
    `--${boundary}--\r\n`;
  return send(port, {
    method: "POST",
    path,
    headers: {
      origin,
      "x-forwarded-host": forwardedHost,
      "x-forwarded-proto": "https",
      "content-type": `multipart/form-data; boundary=${boundary}`,
    },
    body,
  });
}

// Stands in for the Neptlium API: records every request and answers 503, so a
// test can assert that no Admin code path reached the privileged API.
async function startApiRecorder() {
  const requests = [];
  const server = createHttpServer((req, res) => {
    requests.push(`${req.method} ${req.url}`);
    res.writeHead(503, { "content-type": "application/json" }).end("{}");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    requests,
    close: () => new Promise((done) => server.close(done)),
  };
}

// The browser bundles carry the inlined NEXT_PUBLIC_SUPABASE_URL. Refuse a
// build made against a hosted project instead of the CI placeholder.
function assertTestBuild() {
  if (!existsSync(resolve(adminRoot, ".next/BUILD_ID"))) {
    throw new Error("No Admin production build: run `pnpm --filter @neptlium/admin build` first.");
  }
  let placeholderFound = false;
  const pending = [resolve(adminRoot, ".next/static")];
  while (pending.length) {
    const dir = pending.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) pending.push(path);
      else if (entry.name.endsWith(".js")) {
        const text = readFileSync(path, "utf8");
        const ref = LIVE_SUPABASE_REFS.find((candidate) => text.includes(candidate));
        if (ref) throw new Error(`The Admin browser bundle inlines hosted Supabase project ${ref}.`);
        placeholderFound ||= text.includes("example.supabase.co");
      }
    }
  }
  if (!placeholderFound) throw new Error("The Admin build was not made with the placeholder Supabase URL.");
}

export async function startAdmin() {
  assertTestBuild();
  const api = await startApiRecorder();
  const port = await freePort();
  // A fixed environment, not the parent's: server-only values are read at
  // request time, so these decide where the running server could connect.
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "ci-public-placeholder",
    NEXT_PUBLIC_SITE_URL: "https://admin.neptlium.com",
    NEPTLIUM_API_URL: api.origin,
  };
  const child = spawn(process.execPath, [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: adminRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let failure = null;
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  child.once("error", (error) => (failure = error));
  let exited = false;
  child.once("exit", () => (exited = true));

  const stop = async () => {
    if (!exited) {
      await new Promise((done) => {
        child.once("exit", done);
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 5_000).unref();
      });
    }
    await api.close();
  };

  const deadline = Date.now() + 120_000;
  for (;;) {
    if (failure || exited) {
      await stop();
      throw new Error(`next start failed to start: ${failure?.message ?? "exited"}\n${output}`);
    }
    const response = await send(port, { path: "/login" }).catch(() => null);
    if (response?.status === 200) break;
    if (Date.now() > deadline) {
      await stop();
      throw new Error(`next start did not serve /login (last status ${response?.status ?? "none"}):\n${output}`);
    }
    await delay(250);
  }

  return {
    port,
    apiRequests: api.requests,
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
    stop,
  };
}

// The ID Next.js compiled for one exported server action, identified by its
// export name and source file in the build's server action manifest.
export function buildActionId(exportedName, sourceFile) {
  const manifest = JSON.parse(
    readFileSync(resolve(adminRoot, ".next/server/server-reference-manifest.json"), "utf8"),
  );
  const ids = Object.entries(manifest.node ?? {})
    .filter(([, entry]) => entry.exportedName === exportedName && entry.filename?.endsWith(sourceFile))
    .map(([id]) => id);
  if (ids.length !== 1) {
    throw new Error(`Expected one compiled ${exportedName} action from ${sourceFile}, found ${ids.length}.`);
  }
  return ids[0];
}
