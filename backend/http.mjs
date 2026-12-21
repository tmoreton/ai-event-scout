import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { BlockList, isIP } from "node:net";
import { setTimeout as pause } from "node:timers/promises";

const blocked = new BlockList();
for (const [subnet, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 3],
]) {
  blocked.addSubnet(subnet, prefix);
}

const timeoutMs = 12_000;
const maxBytes = 3 * 1024 * 1024;
const product = "AIEventScout";
const userAgent = `${product}/0.1 (public event listing discovery)`;
const cooldownLimit = 128;
const defaultCooldown = 60 * 60_000;
const maxDate = 8_640_000_000_000_000;

export const crawlFormats = Object.freeze({
  html: {
    accept: "text/html, application/xhtml+xml",
    type: /^(text\/html|application\/xhtml\+xml)\b/i,
  },
  ical: {
    accept: "text/calendar, application/ics, text/plain;q=0.5",
    type: /^(text\/(?:calendar|plain)|application\/(?:ics|octet-stream))\b/i,
  },
  rss: {
    accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
    type: /^(application\/(?:rss\+xml|atom\+xml|xml)|text\/(?:xml|plain))\b/i,
  },
  localist: {
    accept: "application/json",
    type: /^application\/(?:json|[a-z0-9.+-]+\+json)\b/i,
  },
});

export function eventUrl(input, base) {
  if (typeof input !== "string" || input.length > 2048) return null;
  try {
    const url = new URL(input, base);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (isIP(url.hostname) || !url.hostname.includes(".") || url.hostname.startsWith("[")) return null;
    url.hash = "";
    for (const name of [...url.searchParams.keys()]) {
      if (/^(utm_.+|fbclid|gclid|mc_[ce]id|ref_src)$/i.test(name)) url.searchParams.delete(name);
    }
    return url.href;
  } catch {
    return null;
  }
}

async function getPublicPage(url, signal, accept) {
  signal.throwIfAborted();
  const { address, family } = await lookup(url.hostname, { family: 4 });
  if (blocked.check(address)) throw new Error("Non-public destination");
  signal.throwIfAborted();

  // The TLS hostname stays the same. Pin the network address to the one checked above.
  return new Promise((resolve, reject) => {
    const request = get(url, {
      agent: false,
      autoSelectFamily: false,
      headers: { "User-Agent": userAgent, Accept: accept },
      lookup: (_hostname, options, callback) => {
        if (options.all) callback(null, [{ address, family }]);
        else callback(null, address, family);
      },
      signal,
    }, resolve);
    request.on("error", reject);
  });
}

async function fetchText(input, { accept, type, limit, beforeRequest, allowMissing, request }) {
  const signal = AbortSignal.timeout(timeoutMs);
  let next = input;
  for (let redirects = 0; redirects <= 5; redirects++) {
    const target = eventUrl(next);
    if (!target) throw new Error("Expected a public HTTPS destination");
    const url = new URL(target);
    if (beforeRequest) await beforeRequest(url);
    const response = await request(url, signal, accept);
    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
      response.destroy();
      next = eventUrl(response.headers.location, url);
      continue;
    }
    if (response.statusCode !== 200) {
      response.destroy();
      if (allowMissing && [400, 404, 410].includes(response.statusCode)) return { url: target, body: "" };
      throw Object.assign(new Error(`HTTP ${response.statusCode}`), { status: response.statusCode, origin: url.origin });
    }
    if (type && !type.test(response.headers["content-type"] ?? "")) {
      response.destroy();
      throw new Error("Unexpected response content type");
    }
    let bytes = 0;
    const chunks = [];
    for await (const chunk of response) {
      bytes += chunk.length;
      if (bytes > limit) throw new Error("Page exceeds size limit");
      chunks.push(chunk);
    }
    return { url: target, body: Buffer.concat(chunks).toString("utf8") };
  }
  throw new Error("Too many redirects");
}

function comparablePath(value) {
  return value.replace(/[^\x00-\x7f]+/gu, encodeURIComponent).replace(/%([\da-f]{2})/gi, (_, hex) => {
    const character = String.fromCharCode(Number.parseInt(hex, 16));
    return /[a-z\d._~-]/i.test(character) ? character : `%${hex.toUpperCase()}`;
  });
}

function pathMatches(path, pattern) {
  const end = pattern.endsWith("$");
  const pieces = (end ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(pieces[0])) return false;
  if (pieces.length === 1) return !end || path === pieces[0];
  let cursor = pieces[0].length;
  for (const piece of pieces.slice(1, end ? -1 : undefined)) {
    const position = path.indexOf(piece, cursor);
    if (position < 0) return false;
    cursor = position + piece.length;
  }
  if (!end) return true;
  const last = pieces.at(-1);
  return path.endsWith(last) && path.length - last.length >= cursor;
}

export function robotsAllows(body, destination) {
  const groups = [];
  let group;
  for (const line of body.split(/\r?\n/)) {
    const field = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line);
    if (!field) continue;
    const [, label, content] = field;
    const directive = label.toLowerCase();
    const value = content.trim();
    if (directive === "user-agent") {
      if (!group || group.hasDirectives) {
        group = { agents: [], rules: [], hasDirectives: false };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    }
    if (!group || !["allow", "disallow"].includes(directive)) continue;
    group.hasDirectives = true;
    if (!value || value.length > 2048) continue;
    group.rules.push({ allow: directive === "allow", pattern: comparablePath(value) });
  }
  const explicit = groups.filter(entry => entry.agents.includes(product.toLowerCase()));
  const applicable = explicit.length ? explicit : groups.filter(entry => entry.agents.includes("*"));
  const path = comparablePath(destination.pathname + destination.search);
  let winner = { length: -1, allow: true };
  for (const { allow, pattern } of applicable.flatMap(entry => entry.rules)) {
    if (!pathMatches(path, pattern)) continue;
    const length = pattern.replace(/[*$]/g, "").length;
    if (length > winner.length || (length === winner.length && allow)) winner = { length, allow };
  }
  return winner.allow;
}

export function retryAfterDeadline(header, now = Date.now()) {
  const value = typeof header === "string" ? header.trim() : "";
  if (/^\d+$/.test(value)) return Math.min(maxDate, now + Number(value) * 1000);
  if (/ GMT$/i.test(value)) {
    const date = Date.parse(value);
    if (Number.isFinite(date)) return Math.max(now, date);
  }
  if (/^[a-z]{3} [a-z]{3} +\d{1,2} \d\d:\d\d:\d\d \d{4}$/i.test(value)) {
    const date = Date.parse(`${value} GMT`);
    if (Number.isFinite(date)) return Math.max(now, date);
  }
  return now + defaultCooldown;
}

function cooldownOrigin(url) {
  return /^(?:www\.)?(?:luma\.com|lu\.ma)$/i.test(url.hostname) ? "https://luma.com" : url.origin;
}

function boundCooldowns(dates, now) {
  return new Map([...dates].filter(([, end]) => end > now)
    .sort((first, second) => second[1] - first[1]).slice(0, cooldownLimit));
}

export function makeCrawler({ cooldowns = {}, onCooldown, request = getPublicPage } = {}) {
  const robots = new Map();
  const nextRequest = new Map();
  const pending = new Map();
  const rateLimited = new Set();
  let cooldownUntil = new Map();
  for (const [key, deadline] of Object.entries(cooldowns ?? {})) {
    const valid = eventUrl(key);
    if (!valid || !Number.isFinite(deadline) || deadline > maxDate) continue;
    const origin = cooldownOrigin(new URL(valid));
    cooldownUntil.set(origin, Math.max(deadline, cooldownUntil.get(origin) ?? 0));
  }
  cooldownUntil = boundCooldowns(cooldownUntil, Date.now());

  const checkCooldown = origin => {
    if (rateLimited.has(origin) || (cooldownUntil.get(origin) ?? 0) > Date.now()) {
      throw Object.assign(new Error("Origin cooldown is active"), { deferred: true });
    }
  };

  // Serialize headers per origin so queued requests see a rate limit before leaving.
  const pacedRequest = (url, signal, accept) => {
    const origin = cooldownOrigin(url);
    const work = (pending.get(origin) ?? Promise.resolve()).then(async () => {
      signal.throwIfAborted();
      checkCooldown(origin);
      const now = Date.now();
      const delay = (nextRequest.get(origin) ?? now) - now;
      if (delay > 0) await pause(delay, undefined, { signal });
      nextRequest.set(origin, Date.now() + 500);
      const response = await request(url, signal, accept);
      const retryAfter = response.headers["retry-after"];
      if (response.statusCode === 429 || (response.statusCode === 503 && retryAfter !== undefined)) {
        response.destroy();
        rateLimited.add(origin);
        const receivedAt = Date.now();
        const deadline = retryAfterDeadline(retryAfter, receivedAt);
        if (deadline > receivedAt) {
          cooldownUntil.set(origin, deadline);
          cooldownUntil = boundCooldowns(cooldownUntil, receivedAt);
          await onCooldown?.(Object.fromEntries(cooldownUntil));
        }
        throw Object.assign(new Error(`HTTP ${response.statusCode}; origin deferred`), {
          status: response.statusCode, origin: url.origin,
        });
      }
      return response;
    });
    const settled = work.then(() => {}, () => {});
    pending.set(origin, settled);
    settled.then(() => {
      if (pending.get(origin) === settled) pending.delete(origin);
    });
    return work;
  };

  const check = async destination => {
    checkCooldown(cooldownOrigin(destination));
    if (!robots.has(destination.origin)) {
      const rules = fetchText(new URL("/robots.txt", destination).href, {
        accept: "text/plain", limit: 512 * 1024, allowMissing: true, request: pacedRequest,
      });
      robots.set(destination.origin, rules);
    }
    const { body } = await robots.get(destination.origin);
    if (!robotsAllows(body, destination)) throw new Error("Destination disallowed by robots.txt");
  };
  return async (url, format = "html", allowsDestination) => {
    if (!Object.hasOwn(crawlFormats, format)) throw new Error("Unsupported source format");
    const result = await fetchText(url, {
      ...crawlFormats[format],
      limit: maxBytes,
      beforeRequest: async destination => {
        if (allowsDestination && !allowsDestination(destination)) throw new Error("Destination outside configured event links");
        await check(destination);
      },
      request: pacedRequest,
    });
    return format === "html" ? { url: result.url, html: result.body } : result;
  };
}

export async function apiJson(url, headers) {
  const result = await fetch(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!result.ok) {
    await result.body?.cancel();
    throw new Error(`HTTP ${result.status}`);
  }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of result.body) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new Error("API response exceeds size limit");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Error("Invalid API response JSON");
  }
}
