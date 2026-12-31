// Preloaded into the Admin test server (`node --require`). Every TCP or TLS
// connection in that process goes through net.Socket#connect; this refuses any
// destination other than loopback and logs it, so the request suite enforces
// and can assert that the server reached no hosted service.
"use strict";
const net = require("node:net");

const LOOPBACK = new Set(["127.0.0.1", "::1", "localhost"]);
const connect = net.Socket.prototype.connect;

net.Socket.prototype.connect = function guardedConnect(...args) {
  // net.connect and tls.connect pass their already-normalized arguments as an array.
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const options = first !== null && typeof first === "object" ? first : { port: first, host: args[1] };
  if (!options.path) {
    const host = options.host ?? "localhost";
    if (!LOOPBACK.has(host)) {
      const error = new Error(`outbound-guard: blocked connection to ${host}:${options.port}`);
      process.stderr.write(`${error.message}\n`);
      process.nextTick(() => this.destroy(error));
      return this;
    }
  }
  return connect.apply(this, args);
};
