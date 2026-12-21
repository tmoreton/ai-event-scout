import { setTimeout as pause } from "node:timers/promises";
import { extractConfirmedEvent, extractEvents, mergeEvents } from "./events.mjs";
import { apiJson, eventUrl, makeCrawler } from "./http.mjs";
import { feedCandidates } from "./feeds.mjs";
import { localistCandidates } from "./localist.mjs";

const sourceLinkLimit = 8;

const queries = [
  "AI meetup",
  "machine learning workshop",
  "AI agents hackathon",
  "generative AI conference",
  "AI builder meetup",
  "LLM workshop",
];

async function boundedMap(inputs, concurrency, operation) {
  const results = new Array(inputs.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(inputs.length, concurrency) }, async () => {
    while (next < inputs.length) {
      const index = next++;
      results[index] = await operation(inputs[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

async function withSource(name, work) {
  try {
    return await work();
  } catch (error) {
    // Error messages contain a status or network error. Query credentials are never logged.
    console.warn(`[scout] ${name}: ${error.message}`);
    return null;
  }
}

function monthLabel(now) {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(now + 21 * 86_400_000);
}

async function webSearch(location, index, round, config, now) {
  const topic = queries[(round + index) % queries.length];
  const useMonth = (Math.floor((round + index) / queries.length) + index) % 2 === 0;
  const q = `${topic} ${location}${useMonth ? ` ${monthLabel(now)}` : ""}`;
  const endpoint = new URL("https://api.search.brave.com/res/v1/web/search");
  endpoint.search = new URLSearchParams({ q, country: "US", search_lang: "en", count: "8" });
  const data = await apiJson(endpoint, {
    Accept: "application/json", "X-Subscription-Token": config.braveKey,
  });
  return (data.web?.results ?? []).map(result => result.url);
}

async function socialSearch(query, key) {
  const endpoint = new URL("https://api.x.com/2/tweets/search/recent");
  endpoint.search = new URLSearchParams({
    query,
    "tweet.fields": "entities",
    max_results: "10",
  });
  const data = await apiJson(endpoint, { Authorization: `Bearer ${key}` });
  return (data.data ?? []).flatMap(post =>
    (post.entities?.urls ?? []).map(link => link.unwound_url ?? link.expanded_url ?? link.url)
  ).filter(url => {
    const target = eventUrl(url);
    return target && !/(^|\.)(?:x|twitter)\.com$/i.test(new URL(target).hostname);
  });
}

export function socialQuery(city, organizers = []) {
  const location = `"${city.name}" ("AI meetup" OR "AI workshop" OR "AI hackathon" OR "AI conference" OR "AI agents")`;
  const filters = "has:links -is:retweet lang:en";
  if (!organizers.length) return `${location} ${filters}`;
  const authors = organizers.map(({ handle }) => `from:${handle}`).join(" OR ");
  const announcements = "register OR RSVP OR meetup OR conference OR workshop OR summit OR tickets";
  return `((${location}) OR ((${authors}) (${announcements}))) ${filters}`;
}

function buildCandidates(groups, previous, limit, rotation) {
  if (!groups.length) return [];
  const first = rotation % groups.length;
  const orderedGroups = [...groups.slice(first), ...groups.slice(0, first)];
  const seen = new Set(previous.flatMap(event => [event.url, ...(event.aliases ?? [])]));
  const urls = [];
  const maxRank = Math.max(0, ...groups.map(group => group.length));
  // Take one result from each search before looking at second-ranked results.
  for (let rank = 0; rank < maxRank && urls.length < limit; rank++) {
    for (const group of orderedGroups) {
      if (urls.length >= limit) break;
      const url = eventUrl(group[rank]);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      urls.push(url);
    }
  }
  return urls;
}

async function readDetails(url, context) {
  const preferred = context.preferredSources.get(eventUrl(url));
  if (preferred) return readSource(preferred, context);
  const page = await context.fetchPage(url);
  const events = extractEvents(page, { ...context, detail: true });
  const matching = events.filter(event => event.url === page.url);
  if (matching.length) return matching;
  const unique = new Map(events.map(event => [event.id, event]));
  return unique.size === 1 ? [...unique.values()] : [];
}

async function readLinkedEvents(urls, context) {
  const events = [];
  for (const url of urls) {
    const linked = await withSource(`${context.source.name} event link at ${new URL(url).hostname}`, () => readDetails(url, context));
    if (linked) events.push(...linked);
  }
  return events;
}

async function readSource(source, context) {
  const sourceContext = { ...context, source };
  const format = source.format ?? "html";
  const page = await context.fetchPage(source.url, format);
  if (format !== "html") {
    const requireAiTopic = source.requireAiTopic !== false;
    const input = { ...page, format, now: context.now, limit: sourceLinkLimit, requireAiTopic };
    const urls = format === "localist" ? localistCandidates(input) : feedCandidates(input);
    return readLinkedEvents(urls, { ...sourceContext, source: { ...source, requireAiTopic } });
  }
  const events = extractEvents(page, sourceContext);
  if (source.confirmedEvent && !events.some(event => event.url === page.url && Date.parse(event.end ?? event.start) >= context.now)) {
    events.push(...extractConfirmedEvent(page, sourceContext));
  }
  if (!source.eventLinkPath) return events;

  const path = new RegExp(source.eventLinkPath);
  const origin = new URL(page.url).origin;
  const urls = new Set();
  for (const anchor of page.html.matchAll(/<a\b[^>]*\shref\s*=\s*["']([^"']+)["']/gi)) {
    const candidate = eventUrl(anchor[1], page.url);
    if (!candidate) continue;
    const url = new URL(candidate);
    if (url.origin === origin && path.test(url.pathname)) urls.add(url.href);
    if (urls.size >= sourceLinkLimit) break;
  }
  events.push(...await readLinkedEvents(urls, sourceContext));
  return events;
}

async function discover(previous, context, config, rotation) {
  const groups = [];
  if (config.xToken) {
    // Include known organizers in the first query without adding another paid search.
    const count = Math.max(4, Math.ceil(context.cities.length / 7));
    for (let index = 0; index < count && index < context.cities.length; index++) {
      const city = context.cities[(rotation * count + index) % context.cities.length];
      const query = socialQuery(city, index === 0 ? config.xOrganizers : []);
      const results = await withSource(`X search for ${city.slug}`, () => socialSearch(query, config.xToken));
      if (results) groups.push(results);
    }
  }
  if (config.braveKey) {
    const locations = [...context.cities.map(city => `${city.name} ${city.state}`), "online virtual United States"];
    for (const [index, place] of locations.entries()) {
      // This cadence also works with the one-request-per-second tier.
      if (index) await pause(1100);
      const results = await withSource(`web search for ${place}`, () => webSearch(place, index, rotation, config, context.now));
      if (results) groups.push(results);
    }
  }
  const urls = buildCandidates(groups, previous, config.maxDiscoveryPages, rotation);
  const results = await boundedMap(urls, config.concurrency, url =>
    withSource(`discovery at ${new URL(url).hostname}`, () => readDetails(url, context))
  );
  return { events: results.flatMap(result => result ?? []), answered: groups.length, candidates: urls.length };
}

export async function runCrawl(previous, config) {
  const now = Date.now();
  const activeSources = config.sources.filter(source => !source.expiresAt || Date.parse(source.expiresAt) >= now);
  const preferredSources = new Map(activeSources.flatMap(source => (source.replaces ?? []).map(url => [eventUrl(url), source])));
  const context = { cities: config.cities, now, preferredSources, fetchPage: makeCrawler() };
  const interval = config.discoveryIntervalMinutes * 60_000;
  const due = (config.braveKey || config.xToken) &&
    (!previous.lastDiscoveryAt || now - Date.parse(previous.lastDiscoveryAt) >= interval);

  const datedOccurrences = new Set(activeSources.filter(source => source.occurrenceLink).map(source => eventUrl(source.url)));
  const nearTerm = previous.events.filter(event => !datedOccurrences.has(event.url) && Date.parse(event.end ?? event.start) >= now &&
    Date.parse(event.start) <= now + 7 * 86_400_000)
    .sort((first, second) => first.checkedAt.localeCompare(second.checkedAt))
    .slice(0, config.maxRecheckPages);
  const calendars = await boundedMap(activeSources, config.concurrency, source =>
    withSource(source.name, () => readSource(source, context))
  );
  const discovered = due ? await discover(previous.events, context, config, previous.rotation ?? 0) : null;
  const rechecked = await boundedMap(nearTerm, config.concurrency, event =>
    withSource(`recheck at ${new URL(event.url).hostname}`, () => readDetails(event.url, {
      ...context,
      source: { city: event.city, name: event.organizer },
    }))
  );
  const calendarCount = calendars.filter(result => result !== null).length;
  const recheckCount = rechecked.filter(result => result !== null).length;
  const checked = calendarCount + recheckCount + (discovered?.answered ?? 0);
  if (!checked) return { state: previous, checked };

  const missingConfirmations = new Set(activeSources.flatMap((source, index) =>
    source.confirmedEvent && calendars[index]?.length === 0 ? [source.url] : []));
  const events = mergeEvents(previous.events.filter(event => !missingConfirmations.has(event.confirmationSource)), [
    ...calendars.flatMap(result => result ?? []),
    ...(discovered?.events ?? []),
    ...rechecked.flatMap(result => result ?? []),
  ], now, config.cities);

  const state = {
    events,
    generatedAt: new Date(now).toISOString(),
    lastDiscoveryAt: discovered?.answered ? new Date(now).toISOString() : previous.lastDiscoveryAt ?? null,
    rotation: (previous.rotation ?? 0) + (discovered?.answered ? 1 : 0),
    sourceChecks: activeSources.map((source, index) => ({
      city: source.city, alsoCovers: source.alsoCovers, name: source.name, url: source.url, format: source.format ?? "html",
      available: calendars[index] !== null,
      upcoming: calendars[index] ? new Set(calendars[index].filter(event => Date.parse(event.end ?? event.start) >= now).map(event => event.id)).size : 0,
    })),
  };
  return {
    state, checked, calendarCount, recheckCount, candidates: discovered?.candidates ?? 0,
  };
}
