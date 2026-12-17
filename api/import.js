import dns from "node:dns/promises";
import net from "node:net";

const MAX_REDIRECTS = 5;
const MAX_BYTES = 5 * 1024 * 1024; // recipe pages are well under this
const TIMEOUT_MS = 10000;

function isPrivateIp(ip) {
  const type = net.isIP(ip);
  if (type === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0
      || a >= 224                               // multicast + reserved
      || (a === 100 && b >= 64 && b <= 127)     // carrier-grade NAT
      || (a === 169 && b === 254)               // link-local / cloud metadata
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || (a === 192 && b === 0)
      || (a === 198 && (b === 18 || b === 19)); // benchmarking
  }
  if (type === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("::ffff:")) return isPrivateIp(lower.slice(7));
    return lower.startsWith("fe80:") || lower.startsWith("fec0:")
      || lower.startsWith("fc") || lower.startsWith("fd");
  }
  return true;
}

async function assertPublicUrl(url) {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("bad protocol");
  const hostname = url.hostname.replace(/^\[|\]$/g, ""); // strip IPv6 brackets
  if (hostname === "localhost" || hostname.endsWith(".localhost")) throw new Error("private host");
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error("private host");
    return;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) throw new Error("private host");
}

// Fetches `start`, following redirects by hand so every hop is checked
// against private addresses (fetch's automatic redirects would skip that).
async function fetchPublic(start, signal) {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url);
    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "manual",
      signal,
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      url = new URL(location, url);
      continue;
    }
    return response;
  }
  throw new Error("too many redirects");
}

// Reads the body as text, giving up once it passes MAX_BYTES.
async function readCapped(response) {
  const declared = Number(response.headers.get("content-length"));
  if (declared > MAX_BYTES) throw new Error("too large");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const url = req.method === "GET" ? req.query.url : req.body?.url;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "URL required" });
  }

  let target;
  try {
    target = new URL(url);
  } catch {
    return res.status(400).json({ error: "Invalid URL" });
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return res.status(400).json({ error: "Invalid URL" });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let response;
    try {
      response = await fetchPublic(target, controller.signal);
    } catch (e) {
      if (e.message === "private host" || e.message === "bad protocol") {
        return res.status(400).json({ error: "That URL can't be fetched" });
      }
      throw e;
    }
    if (!response.ok) {
      await response.body?.cancel();
      return res.status(422).json({ error: `Failed to fetch page (${response.status})` });
    }
    let html;
    try {
      html = await readCapped(response);
    } catch (e) {
      if (e.message === "too large") {
        return res.status(422).json({ error: "That page is too large to import" });
      }
      throw e;
    }
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ html });
  } catch {
    return res.status(422).json({ error: "Failed to fetch page" });
  } finally {
    clearTimeout(timer);
  }
}
