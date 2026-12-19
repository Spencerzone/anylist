// Tests for the recipe import endpoint (api/import.js).
// Run with: npm run test:api   (Node's built-in test runner; DNS and fetch are stubbed)
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import handler from "../../api/import.js";

const PUBLIC_IPS = { "example.com": "93.184.216.34", "evil.test": "93.184.216.35", "internal.test": "10.0.0.5" };
dns.lookup = async (host) => [{ address: PUBLIC_IPS[host] ?? "93.184.216.36", family: 4 }];

let routes, fetched;
globalThis.fetch = async (url) => {
  fetched.push(url);
  if (!routes[url]) throw new Error(`unexpected fetch ${url}`);
  return routes[url]();
};
const page = (body, status = 200) => () => new Response(body, { status });
const redirect = (location, status = 302) => () => new Response(null, { status, headers: { location } });

beforeEach(() => { routes = {}; fetched = []; });

async function call(url) {
  const out = {};
  const res = {
    setHeader() {},
    status(code) { out.status = code; return this; },
    json(body) { out.body = body; return this; },
  };
  await handler({ method: "GET", query: { url } }, res);
  return out;
}

test("returns the page HTML", async () => {
  routes["https://example.com/ok"] = page("<html>recipe</html>");
  assert.deepEqual(await call("https://example.com/ok"), { status: 200, body: { html: "<html>recipe</html>" } });
});

test("rejects private and loopback addresses without fetching", async () => {
  for (const url of ["http://127.0.0.1/", "http://[::1]/", "http://10.1.2.3/", "http://169.254.169.254/",
    "http://100.64.1.1/", "https://internal.test/", "http://localhost:3000/"]) {
    const r = await call(url);
    assert.equal(r.status, 400, url);
  }
  assert.deepEqual(fetched, []);
});

test("rejects non-http URLs", async () => {
  assert.equal((await call("ftp://example.com/")).status, 400);
  assert.equal((await call("not a url")).status, 400);
});

test("blocks a redirect to a private address before following it", async () => {
  routes["https://evil.test/a"] = redirect("http://169.254.169.254/latest/meta-data");
  routes["https://evil.test/b"] = redirect("https://internal.test/", 301);
  assert.equal((await call("https://evil.test/a")).status, 400);
  assert.equal((await call("https://evil.test/b")).status, 400);
  assert.deepEqual(fetched, ["https://evil.test/a", "https://evil.test/b"]);
});

test("follows relative redirects to public pages", async () => {
  routes["https://evil.test/start"] = redirect("/next");
  routes["https://evil.test/next"] = page("followed");
  assert.deepEqual(await call("https://evil.test/start"), { status: 200, body: { html: "followed" } });
});

test("gives up after too many redirects", async () => {
  routes["https://example.com/loop"] = redirect("/loop");
  assert.equal((await call("https://example.com/loop")).status, 422);
  assert.equal(fetched.length, 6); // first request + 5 redirects
});

test("refuses pages over 5 MB", async () => {
  routes["https://example.com/big"] = page("x".repeat(6 * 1024 * 1024));
  const r = await call("https://example.com/big");
  assert.equal(r.status, 422);
  assert.match(r.body.error, /too large/);
});

test("reports upstream errors", async () => {
  routes["https://example.com/missing"] = page("nope", 404);
  assert.deepEqual(await call("https://example.com/missing"),
    { status: 422, body: { error: "Failed to fetch page (404)" } });
});
