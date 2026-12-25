// Starts the real Admin production server (`next start` on the built output)
// and sends raw HTTP requests to it, so request-level checks exercise the
// pinned Next.js Origin check, the Admin proxy and the Admin routes rather than
// configuration values alone.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createServer as createHttpServer, request } from "node:http";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const adminRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const nextBin = createRequire(resolve(adminRoot, "package.json")).resolve("next/dist/bin/next");

// Not a real action: requests carrying it pass or fail the Origin check before
// Next.js looks the action up, and an accepted one ends as "action not found".
// Valid against `next start` only: under `next dev` a page without actions
// answers 404 before the Origin check, whatever the Origin.
export const UNKNOWN_ACTION_ID = "7f".repeat(21);
export const ACTION_NOT_FOUND_HEADER = "x-nextjs-action-not-found";
export const ORIGIN_REJECTED_LOG = "does not match `origin` header";
export const OUTBOUND_BLOCKED_LOG = "outbound-guard: blocked connection";
const outboundGuard = resolve(dirname(fileURLToPath(import.meta.url)), "outbound-guard.cjs");

// Hosted Supabase projects. Browser output that names either, or server output
// that names production, is not a test build. Server output may name Dev:
// `lib/api/client.ts` compares the configured URL with the Dev origin.
const PRODUCTION_SUPABASE_REF = "udghxwlhztwxvkjaefjh";
const DEV_SUPABASE_REF = "ntbaoylcrwkowqqvzkno";

const delay = (ms) => new Promise((done) => setTimeout(done, ms));

// One request with an absolute deadline. Settles once: on the response's end,
// or with an error if the request or response fails, the response closes
// before it ends, or the deadline passes.
export function send(port, { method = "GET", path = "/", headers = {}, body, timeoutMs = 60_000 } = {}) {
  return new Promise((resolveResponse, reject) => {
    let settled = false;
    let deadline;
    const settle = (finish, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      finish(value);
    };
    const req = request({ host: "127.0.0.1", port, method, path, headers }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () =>
        settle(resolveResponse, {
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString("utf8"),
        }),
      );
      res.on("error", (error) => settle(reject, error));
      res.on("close", () => settle(reject, new Error(`${method} ${path}: response closed before it ended`)));
    });
    deadline = setTimeout(
      () => req.destroy(new Error(`${method} ${path} did not complete within ${timeoutMs} ms`)),
      timeoutMs,
    );
    req.on("error", (error) => settle(reject, error));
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
// test can assert that no Admin code path reached the configured API. Other
// destinations are refused by the outbound guard preloaded into the server.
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

function* buildScripts(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* buildScripts(path);
    else if (entry.name.endsWith(".js")) yield [path, readFileSync(path, "utf8")];
  }
}

// The build inlines NEXT_PUBLIC_SUPABASE_URL into browser and server output.
// Refuse a build made against a hosted project instead of the CI placeholder.
function assertTestBuild() {
  if (!existsSync(resolve(adminRoot, ".next/BUILD_ID"))) {
    throw new Error("No Admin production build: run `pnpm --filter @neptlium/admin build` first.");
  }
  const scans = [
    [".next/static", [PRODUCTION_SUPABASE_REF, DEV_SUPABASE_REF]],
    [".next/server", [PRODUCTION_SUPABASE_REF]],
  ];
  let placeholderFound = false;
  for (const [dir, refs] of scans) {
    for (const [path, text] of buildScripts(resolve(adminRoot, dir))) {
      const ref = refs.find((candidate) => text.includes(candidate));
      if (ref) throw new Error(`The Admin build output ${path} names hosted Supabase project ${ref}.`);
      if (dir === ".next/static") placeholderFound ||= text.includes("example.supabase.co");
    }
  }
  if (!placeholderFound) throw new Error("The Admin build was not made with the placeholder Supabase URL.");
}

export async function startAdmin() {
  assertTestBuild();
  const api = await startApiRecorder();
  try {
    return await startServer(api);
  } catch (error) {
    await api.close();
    throw error;
  }
}

async function startServer(api) {
  // A fixed environment, not the parent's: server-only values are read at
  // request time, so these decide where the running server could connect.
  // The outbound guard refuses any non-loopback connection the server attempts.
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_OPTIONS: `--require ${outboundGuard}`,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "ci-public-placeholder",
    NEXT_PUBLIC_SITE_URL: "https://admin.neptlium.com",
    NEPTLIUM_API_URL: api.origin,
  };
  // Port 0: the child binds a free port itself and logs it, so readiness
  // probes reach this child and no other listener.
  const child = spawn(process.execPath, [nextBin, "start", "-p", "0", "-H", "127.0.0.1"], {
    cwd: adminRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let failure = null;
  let exited = false;
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  // A child that failed to spawn may never emit "exit": count it as exited.
  child.once("error", (error) => {
    failure = error;
    exited = true;
  });
  child.once("exit", () => (exited = true));

  // Ends the child, waiting at most 10 seconds even if it never reports exit.
  const stopChild = async () => {
    if (exited) return;
    await new Promise((done) => {
      const finish = () => {
        clearTimeout(kill);
        clearTimeout(giveUp);
        done();
      };
      child.once("exit", finish);
      child.once("error", finish);
      const kill = setTimeout(() => child.kill("SIGKILL"), 5_000);
      const giveUp = setTimeout(finish, 10_000);
      child.kill("SIGTERM");
    });
  };
  const stop = async () => {
    await stopChild();
    await api.close();
  };

  const deadline = Date.now() + 120_000;
  let port = null;
  for (;;) {
    if (failure || exited) {
      await stopChild();
      throw new Error(`next start failed to start: ${failure?.message ?? "exited"}\n${output}`);
    }
    port ??= Number(/Local:\s+http:\/\/127\.0\.0\.1:(\d+)/.exec(output)?.[1]) || null;
    const response = port ? await send(port, { path: "/login", timeoutMs: 5_000 }).catch(() => null) : null;
    if (response?.status === 200) break;
    if (Date.now() > deadline) {
      await stopChild();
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
