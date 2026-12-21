import { isAiTopic } from "./events.mjs";
import { eventUrl } from "./http.mjs";

const day = 86_400_000;
const maxFeedBytes = 3 * 1024 * 1024;
const maxEntryLinks = 24;
const xmlEntities = { amp: "&", apos: "'", gt: ">", lt: "<", quot: '"' };

function decodeXml(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|apos|gt|lt|quot);/gi, (match, entity) => {
    if (!entity.startsWith("#")) return xmlEntities[entity] ?? match;
    const value = entity.startsWith("#x") ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return value > 0 && value <= 0x10ffff && (value < 0xd800 || value > 0xdfff)
      ? String.fromCodePoint(value) : match;
  });
}

function candidateUrl(value, base) {
  const trimmed = value?.trim();
  const url = trimmed && eventUrl(trimmed, base);
  if (!url) return null;
  const { hostname, pathname } = new URL(url);
  if (/\.(?:localhost|local|internal)\.?$/i.test(hostname) || /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i.test(pathname)) return null;
  return url;
}

function embeddedLinks(content, base) {
  const links = new Set();
  for (const match of content.matchAll(/<a\b[^<>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s<>"']+))[^<>]*>/gi)) {
    if (/\brel\s*=\s*['"](?:tag|mention)['"]/i.test(match[0])) continue;
    const url = candidateUrl(decodeXml(match[1] ?? match[2] ?? match[3]), base);
    if (url) links.add(url);
    if (links.size >= maxEntryLinks) break;
  }
  if (!links.size) {
    const plain = decodeXml(content.replace(/<[^>]*>/g, " "));
    for (const match of plain.matchAll(/https:\/\/[^\s<>"']{1,2048}/gi)) {
      const url = candidateUrl(match[0].replace(/[).,;!?\]]+$/, ""), base);
      if (url) links.add(url);
      if (links.size >= maxEntryLinks) break;
    }
  }
  return [...links];
}

function likelyEventLink(url) {
  const { hostname, pathname } = new URL(url);
  if (/^(?:www\.)?(?:luma\.com|lu\.ma)$/.test(hostname)) return pathname.split("/").filter(Boolean).length === 1;
  if (hostname.startsWith("events.") && pathname !== "/") return true;
  return /\/(?:events?|e|register)\/[^/]+/i.test(pathname);
}

function discoveryPriority(requireAiTopic, text, urls) {
  const topic = requireAiTopic && isAiTopic(text) ? 2 : 0;
  return topic + (urls.some(likelyEventLink) ? 1 : 0);
}

function calendarDate(value) {
  const parts = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value);
  if (!parts) return null;
  const [, year, month, date, hours, minutes, seconds, utc] = parts;
  const civilDay = Date.UTC(Number(year), Number(month) - 1, Number(date));
  const check = new Date(civilDay);
  if (check.getUTCFullYear() !== Number(year) || check.getUTCMonth() + 1 !== Number(month) ||
      check.getUTCDate() !== Number(date) || Number(hours) > 23 || Number(minutes) > 59 || Number(seconds) > 60) return null;
  const clock = hours ? ((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000 : 0;
  // The civil value is for ordering only. Only an explicit Z denotes a UTC instant.
  return { civilDay, order: civilDay + clock, utc: Boolean(utc), allDay: !hours };
}

function calendarEntries(body, base, now, requireAiTopic) {
  const components = [];
  const records = [];
  let calendarSeen = false;
  let cancellation = false;
  let event;
  const lines = body.replace(/\r?\n[ \t]/g, "").split(/\r\n|\n|\r/);
  for (const line of lines) {
    if (!line.trim()) continue;
    const property = /^([A-Z0-9-]+)(?:;(?:[^":]|"[^"]*")*)?:(.*)$/i.exec(line);
    if (!property || (!components.length && property[1].toUpperCase() !== "BEGIN")) throw new Error("Malformed iCalendar feed");
    const key = property[1].toUpperCase();
    const value = property[2].trim();
    const type = value.toUpperCase();
    if (key === "BEGIN") {
      if (!components.length) {
        if (calendarSeen || type !== "VCALENDAR") throw new Error("Malformed iCalendar feed");
        calendarSeen = true;
      }
      if (!type || components.length >= 20 || (type === "VEVENT" && components.length !== 1)) throw new Error("Malformed iCalendar feed");
      components.push(type);
      if (type === "VEVENT") event = new Map();
    } else if (key === "END") {
      if (components.pop() !== type) throw new Error("Malformed iCalendar feed");
      if (type === "VEVENT") records.push(event);
    } else if (components.at(-1) === "VEVENT") {
      if (!event.has(key)) event.set(key, value);
    } else if (components.length === 1 && key === "METHOD" && type === "CANCEL") {
      cancellation = true;
    }
  }
  if (!calendarSeen || components.length) throw new Error("Malformed iCalendar feed");
  if (cancellation) return [];

  const occurrenceKey = entry => entry.get("UID") && `${entry.get("UID")}\n${entry.get("RECURRENCE-ID") ?? entry.get("DTSTART") ?? ""}`;
  const cancelled = new Set(records.filter(entry => entry.get("STATUS")?.toUpperCase() === "CANCELLED").map(occurrenceKey).filter(Boolean));
  const today = Math.floor(now / day) * day;
  const earliestLocalDay = Math.floor((now - 14 * 3_600_000) / day) * day;
  const entries = [];
  for (const entry of records) {
    if (entry.get("STATUS")?.toUpperCase() === "CANCELLED" || cancelled.has(occurrenceKey(entry))) continue;
    const start = calendarDate(entry.get("DTSTART"));
    const end = entry.has("DTEND") ? calendarDate(entry.get("DTEND")) : null;
    if (!start || start.civilDay > today + 365 * day || (entry.has("DTEND") && !end)) continue;
    if (end && (start.utc && end.utc ? end.order < start.order : end.civilDay < start.civilDay)) continue;
    const last = end ?? start;
    // DTEND is exclusive for all-day entries. Without a timezone the feed only supplies a civil date.
    if (last.utc ? last.order < now : last.civilDay < earliestLocalDay ||
        (end?.allDay && last.civilDay === earliestLocalDay)) continue;

    const description = entry.get("DESCRIPTION")?.replace(/\\[nN]/g, " ").replace(/\\([,;\\])/g, "$1") ?? "";
    const direct = candidateUrl(entry.get("URL"), base) ??
      (/^https:\/\//i.test(entry.get("UID") ?? "") ? candidateUrl(entry.get("UID"), base) : null);
    const urls = direct ? [direct] : embeddedLinks(description, base);
    if (!urls.length) continue;
    const priority = discoveryPriority(requireAiTopic, `${entry.get("SUMMARY") ?? ""} ${description}`, urls);
    entries.push({ priority, order: start.order, urls });
  }
  return entries.sort((first, second) => second.priority - first.priority || first.order - second.order);
}

const xmlToken = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\/[A-Za-z_][\w:.-]*\s*>|<[A-Za-z_][\w:.-]*(?:\s+[A-Za-z_][\w:.-]*\s*=\s*(?:"[^"]*"|'[^']*'))*\s*\/?>|[^<]+/g;
const xmlTag = /^<(\/?)([A-Za-z_][\w:.-]*)([\s\S]*?)(\/?)>$/;
const xmlAttribute = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const contentFields = new Set(["content", "description", "encoded", "summary"]);
const dateFields = new Set(["date", "pubdate", "published", "updated"]);

function rssEntries(body, base, requireAiTopic) {
  const nodes = [];
  const entries = [];
  const feedOrigin = new URL(base).origin;
  let root;
  let hasChannel = false;
  let offset = 0;
  let entry;

  function closeNode(name) {
    const node = nodes.pop();
    if (node?.name !== name) throw new Error("Malformed RSS or Atom feed");
    const { field } = node;
    if (field?.depth === nodes.length + 1) {
      const text = field.text.join("");
      if (contentFields.has(field.name)) {
        entry.text.push(text);
        if (entry.embedded.length < maxEntryLinks) entry.embedded.push(...embeddedLinks(text, field.base));
      } else if (field.name === "title") {
        entry.text.push(text);
      } else if (dateFields.has(field.name)) {
        const date = Date.parse(text);
        if (Number.isFinite(date)) entry.date = Math.max(entry.date, date);
      } else if (field.name === "link" || field.name === "id" || field.name === "guid" && field.permalink) {
        const links = field.name === "link" ? entry.links : entry.fallback;
        const url = (field.name === "link" || /^\s*https:\/\//i.test(text)) && candidateUrl(text, field.base);
        if (url && links.length < maxEntryLinks) links.push(url);
      }
    }
    if (entry?.depth === nodes.length + 1) {
      const outsideFeed = url => new URL(url).origin !== feedOrigin;
      const direct = entry.links.length ? entry.links : entry.fallback;
      const urls = [...direct.filter(outsideFeed), ...entry.embedded.filter(outsideFeed), ...direct, ...entry.embedded];
      const priority = discoveryPriority(requireAiTopic, entry.text.join(" "), urls);
      if (urls.length) entries.push({ priority, order: entry.date, urls: [...new Set(urls)] });
      entry = undefined;
    }
  }

  for (const match of body.matchAll(xmlToken)) {
    if (match.index !== offset) throw new Error("Malformed RSS or Atom feed");
    const token = match[0];
    offset += token.length;
    if (token.startsWith("<!--") || token.startsWith("<?")) continue;
    const parent = nodes.at(-1);
    const tag = xmlTag.exec(token);
    if (!tag) {
      if (!parent && token.trim()) throw new Error("Malformed RSS or Atom feed");
      if (parent?.field) parent.field.text.push(token.startsWith("<![CDATA[") ? token.slice(9, -3) : decodeXml(token));
      continue;
    }
    const [, closing, name, attributes, selfClosing] = tag;
    if (closing) {
      closeNode(name);
      continue;
    }
    const local = name.split(":").at(-1).toLowerCase();
    if (!parent) {
      if (root || !["rss", "rdf", "feed"].includes(local)) throw new Error("Expected an RSS or Atom feed");
      root = local;
    }
    if (nodes.length >= 100) throw new Error("RSS or Atom feed exceeds nesting limit");
    if (nodes.length === 1 && local === "channel") hasChannel = true;
    const attrs = Object.fromEntries([...attributes.matchAll(xmlAttribute)].map(attr => [attr[1], decodeXml(attr[2] ?? attr[3])]));
    const parentBase = parent?.base ?? base;
    const nodeBase = candidateUrl(attrs["xml:base"], parentBase) ?? parentBase;
    const depth = nodes.length + 1;
    let field = parent?.field;
    if (root === "feed" && depth === 2 && local === "entry" || root === "rdf" && depth === 2 && local === "item" ||
        root === "rss" && depth === 3 && parent?.local === "channel" && local === "item") {
      entry = { depth, links: [], fallback: [], embedded: [], date: 0, text: [] };
    } else if (entry && depth === entry.depth + 1) {
      if (local === "link" && attrs.href) {
        const href = !attrs.rel || attrs.rel.toLowerCase() === "alternate" ? candidateUrl(attrs.href, nodeBase) : null;
        if (href && entry.links.length < maxEntryLinks) entry.links.push(href);
      } else if (contentFields.has(local) && !name.startsWith("media:") || dateFields.has(local) || ["title", "link", "guid", "id"].includes(local)) {
        field = { depth, name: local, base: nodeBase, permalink: attrs.isPermaLink?.toLowerCase() !== "false", text: [] };
      }
    } else if (field && contentFields.has(field.name) && local === "a" && !["tag", "mention"].includes(attrs.rel)) {
      const href = candidateUrl(attrs.href, nodeBase);
      if (href && entry.embedded.length < maxEntryLinks) entry.embedded.push(href);
    }
    nodes.push({ name, local, base: nodeBase, field });
    if (selfClosing) closeNode(name);
  }
  if (offset !== body.length || nodes.length || !root || (root !== "feed" && !hasChannel)) throw new Error("Malformed RSS or Atom feed");
  return entries.sort((first, second) => second.priority - first.priority || second.order - first.order);
}

export function feedCandidates({ format, body, url, now = Date.now(), limit = 8, requireAiTopic = true }) {
  if (typeof body !== "string" || Buffer.byteLength(body) > maxFeedBytes) throw new Error("Invalid feed body or size");
  const base = eventUrl(url);
  if (!base || !Number.isFinite(Number(now)) || !Number.isSafeInteger(limit) || limit < 0) throw new Error("Invalid feed context");
  const text = body.replace(/^\uFEFF/, "").trim();
  let entries;
  if (format === "ical") entries = calendarEntries(text, base, Number(now), requireAiTopic);
  else if (format === "rss") entries = rssEntries(text, base, requireAiTopic);
  else throw new Error("Unknown feed format");

  const result = new Set();
  const ranks = entries.reduce((length, entry) => Math.max(length, entry.urls.length), 0);
  for (let rank = 0; rank < ranks && result.size < limit; rank++) {
    for (const entry of entries) {
      if (entry.urls[rank] && entry.urls[rank] !== base) result.add(entry.urls[rank]);
      if (result.size >= limit) break;
    }
  }
  return [...result];
}
