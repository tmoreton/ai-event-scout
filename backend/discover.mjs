import { setTimeout as pause } from "node:timers/promises";
import { extractConfirmedEvent, extractEvents, isAiTopic, mergeEvents } from "./events.mjs";
import { apiJson, eventUrl, makeCrawler } from "./http.mjs";
import { feedCandidates } from "./feeds.mjs";
import { localistCandidates } from "./localist.mjs";
import { isDirectMeetingUrl } from "./public-events.mjs";

const sourceLinkLimit = 8;
const submissionLimit = 12;
const day = 86_400_000;
const coverageDays = 30;
const minimumCoverage = 3;
const activeStatuses = new Set(["scheduled", "rescheduled"]);
const restrictedSubmission = /\b(?:invit(?:e|ation)[ -]only|by invitation|invitation required|private event|not open to the public|(?:members|employees|students|faculty|staff)[ -]only)\b/i;
const closedRegistration = /\b(?:registration (?:is )?closed|join (?:the )?waitlist|this event is (?:invit(?:e|ation)[ -]only|private)|this is an? (?:invit(?:e|ation)[ -]only|private) event)\b/i;

const webStrategies = [
  { name: "events", query: place => `${place} ("AI meetup" OR "AI workshop" OR "AI hackathon" OR "AI conference")` },
  { name: "meetup", query: place => `site:meetup.com ${place} ("AI" OR "machine learning") ("meetup" OR "workshop")` },
  { name: "luma", query: place => `(site:luma.com OR site:lu.ma) ${place} ("AI" OR "machine learning")` },
  { name: "organizers", query: place => `${place} ("artificial intelligence" OR "AI builders" OR "machine learning") ("calendar" OR "events" OR "seminars")` },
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
    if (!error.deferred) console.warn(`[scout] ${name}: ${error.message}`);
    return null;
  }
}

function monthLabel(now) {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(now + 21 * 86_400_000);
}

async function webSearch(location, strategy, position, config, now) {
  const useMonth = Math.floor(position / webStrategies.length) % 2 === 0;
  const { query } = webStrategies[strategy];
  const q = `${query(location)}${useMonth ? ` ${monthLabel(now)}` : ""}`;
  const endpoint = new URL("https://api.search.brave.com/res/v1/web/search");
  endpoint.search = new URLSearchParams({ q, country: "US", search_lang: "en", count: "12" });
  const data = await apiJson(endpoint, {
    Accept: "application/json", "X-Subscription-Token": config.braveKey,
  });
  const candidates = [];
  for (const result of data.web?.results ?? []) {
    const url = eventUrl(result.url);
    if (!url || !isAiTopic(`${result.title ?? ""} ${result.description ?? ""}`)) continue;
    const { hostname, pathname } = new URL(url);
    const detail = /\/(?:events?|e)\/[^/]/.test(pathname) ||
      (["luma.com", "lu.ma"].includes(hostname) && /^\/[a-z\d-]{8,}\/?$/i.test(pathname));
    const score = 2 * Number(detail) + Number(isAiTopic(result.title ?? ""));
    candidates.push({ url, score });
  }
  return candidates.sort((first, second) => second.score - first.score).map(item => item.url);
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

function buildCandidates(groups, previous, sourceUrls, limit, rotation) {
  if (!groups.length) return [];
  const first = rotation % groups.length;
  const orderedGroups = [...groups.slice(first), ...groups.slice(0, first)];
  const seen = new Set([...sourceUrls, ...previous.flatMap(event => [event.url, ...(event.aliases ?? [])])]);
  const urls = [];
  const maxRank = Math.max(0, ...groups.map(group => group.urls.length));
  // Take one result from each search before looking at second-ranked results.
  for (let rank = 0; rank < maxRank && urls.length < limit; rank++) {
    for (const group of orderedGroups) {
      if (urls.length >= limit) break;
      const url = eventUrl(group.urls[rank]);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      urls.push({ url, check: group.check });
    }
  }
  return urls;
}

function coverageByCity(events, now) {
  const counts = new Map();
  for (const event of events) {
    const start = Date.parse(event.start);
    if (!activeStatuses.has(event.status) || !(start >= now && start <= now + coverageDays * day)) continue;
    const city = event.city ?? "online";
    counts.set(city, (counts.get(city) ?? 0) + 1);
  }
  return counts;
}

export function planCoverageSearches(cities, events, now, cursor, limit) {
  if (!cities.length || limit <= 0) return { selected: [], cursor };
  const coverage = coverageByCity(events, now);
  const start = Number.isSafeInteger(cursor) && cursor >= 0 ? cursor % cities.length : 0;
  const selected = [];
  let visited = 0;
  // Start after the last city considered, so perpetual gaps cannot starve the rest.
  while (visited < cities.length && selected.length < limit) {
    const index = (start + visited++) % cities.length;
    const city = cities[index];
    if ((coverage.get(city.slug) ?? 0) < minimumCoverage) selected.push({ city, index });
  }
  return { selected, cursor: (start + visited) % cities.length };
}

function countYield(previous, events, batches, cities, now) {
  const known = new Set(previous.map(event => event.id));
  const newlyPublished = events.filter(event => !known.has(event.id) && activeStatuses.has(event.status) &&
    Date.parse(event.end ?? event.start) >= now);
  const unclaimed = new Map(newlyPublished.map(event => [event.id, event]));
  const newByCity = new Map();
  for (const event of newlyPublished) {
    const city = event.city ?? "online";
    newByCity.set(city, (newByCity.get(city) ?? 0) + 1);
  }
  // Merge retains the ID of the first occurrence it inserts; use that ID to assign
  // one credit in processing order, even when other sources offer different URLs.
  for (const { check, records } of batches) {
    for (const candidate of records ?? []) {
      const event = unclaimed.get(candidate.id);
      if (!event || !activeStatuses.has(candidate.status)) continue;
      unclaimed.delete(event.id);
      const city = event.city ?? "online";
      check.netNew++;
      check.netNewByCity[city] = (check.netNewByCity[city] ?? 0) + 1;
    }
  }
  const coverage = coverageByCity(events, now);
  return [...cities.map(city => city.slug), "online"].map(city => ({
    city, upcoming30Days: coverage.get(city) ?? 0, netNew: newByCity.get(city) ?? 0,
  }));
}

const priorTotal = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const strategyKey = (city, name) => `${city}:${name}`;

function loadStrategyYield(previous, cities) {
  const validCities = new Set([...cities.map(city => city.slug), "online"]);
  const validStrategies = new Set(webStrategies.map(strategy => strategy.name));
  const history = new Map();
  for (const record of Array.isArray(previous) ? previous : []) {
    if (!validCities.has(record?.city) || !validStrategies.has(record?.strategy)) continue;
    const { city, strategy } = record;
    history.set(strategyKey(city, strategy), {
      city, strategy, successfulChecks: priorTotal(record.successfulChecks), totalNetNew: priorTotal(record.totalNetNew),
    });
  }
  return history;
}

function coverageStrategy(history, city, baseline) {
  let best = (baseline + 1) % webStrategies.length;
  let bestRate = 0;
  for (let offset = 1; offset < webStrategies.length; offset++) {
    const index = (baseline + offset) % webStrategies.length;
    const result = history.get(strategyKey(city, webStrategies[index].name));
    if (!result?.successfulChecks || !result.totalNetNew) continue;
    const rate = result.totalNetNew / result.successfulChecks;
    if (rate > bestRate) {
      best = index;
      bestRate = rate;
    }
  }
  return best;
}

function recordStrategyYield(history, checks) {
  for (const check of checks) {
    if (check.provider !== "brave" || !check.available) continue;
    const key = strategyKey(check.city, check.strategy);
    const existing = history.get(key);
    history.set(key, {
      city: check.city, strategy: check.strategy,
      successfulChecks: (existing?.successfulChecks ?? 0) + 1,
      totalNetNew: (existing?.totalNetNew ?? 0) + (check.netNewByCity[check.city] ?? 0),
    });
  }
}

export function outboundEventLinkRules(source) {
  const targets = source.eventLinkTargets;
  if (targets === undefined) return new Map();
  const invalid = () => new Error(`Invalid eventLinkTargets for ${source.name}`);
  if ((source.format ?? "html") !== "html" || !targets || typeof targets !== "object" || Array.isArray(targets)) throw invalid();
  const entries = Object.entries(targets);
  if (!entries.length) throw invalid();
  return new Map(entries.map(([origin, path]) => {
    const url = eventUrl(origin);
    if (!url || new URL(url).origin !== origin || typeof path !== "string" ||
        !path.startsWith("^/") || !path.endsWith("$")) throw invalid();
    return [origin, new RegExp(`^(?:${path})$`)];
  }));
}

function matchesEventPage(event, destination) {
  const canonical = new URL(event.url);
  return canonical.origin === destination.origin &&
    canonical.pathname.replace(/\/$/, "") === destination.pathname.replace(/\/$/, "") &&
    (!canonical.search || canonical.search === destination.search);
}

function outboundDetails(page, url, context) {
  if (!context.publishableUrl(page) || isDirectMeetingUrl(page.url)) return [];
  const destination = new URL(page.url);
  const events = extractEvents(page, { ...context, source: undefined, detail: true })
    .filter(event => matchesEventPage(event, destination) && Date.parse(event.end ?? event.start) >= context.now);
  const visible = page.html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const closed = closedRegistration.test(visible);
  const restricted = events.filter(event => activeStatuses.has(event.status) &&
    (closed || restrictedSubmission.test(`${event.title} ${event.description ?? ""}`)));
  if (restricted.length || (closed && !events.length)) {
    for (const address of [url, page.url, ...restricted.map(event => event.url)]) context.restrictedRegistrations.add(address);
  }
  return events.filter(context.publishableUrl);
}

async function readDetails(url, context, allowsDestination) {
  if (context.excludedEventUrls.has(url) || context.restrictedRegistrations.has(url)) return [];
  if (allowsDestination) return outboundDetails(await context.fetchPage(url, "html", allowsDestination), url, context);
  const preferred = context.preferredSources.get(eventUrl(url));
  if (preferred) return readSource(preferred, context);
  const page = await context.fetchPage(url);
  const events = extractEvents(page, { ...context, detail: true }).filter(context.publishableUrl);
  const matching = events.filter(event => event.url === page.url);
  if (matching.length) return matching;
  const unique = new Map(events.map(event => [event.id, event]));
  return unique.size === 1 ? [...unique.values()] : [];
}

async function readLinkedEvents(urls, context, allowsDestination) {
  const events = [];
  for (const url of urls) {
    const linked = await withSource(`${context.source.name} event link at ${new URL(url).hostname}`, () => readDetails(url, context, allowsDestination));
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
  const events = extractEvents(page, sourceContext).filter(context.publishableUrl);
  if (source.confirmedEvent && !events.some(event => event.url === page.url && Date.parse(event.end ?? event.start) >= context.now)) {
    events.push(...extractConfirmedEvent(page, sourceContext));
  }
  const targets = outboundEventLinkRules(source);
  if (!source.eventLinkPath && !targets.size) return events;

  const path = source.eventLinkPath ? new RegExp(source.eventLinkPath) : null;
  const origin = new URL(page.url).origin;
  const urls = new Set();
  const outbound = new Set();
  const allowsDestination = url => targets.get(url.origin)?.test(url.pathname) === true;
  for (const anchor of page.html.matchAll(/<a\b[^>]*\shref\s*=\s*["']([^"']+)["']/gi)) {
    const candidate = eventUrl(anchor[1].replace(/&amp;/gi, "&"), page.url);
    if (!candidate || context.excludedEventUrls.has(candidate) || isDirectMeetingUrl(candidate)) continue;
    const url = new URL(candidate);
    if (allowsDestination(url)) outbound.add(candidate);
    else if (url.origin === origin && path?.test(url.pathname)) urls.add(candidate);
    if (urls.size + outbound.size >= sourceLinkLimit) break;
  }
  events.push(...await readLinkedEvents(urls, sourceContext));
  events.push(...await readLinkedEvents(outbound, sourceContext, allowsDestination));
  return events;
}

function planSubmissions(records, cities, now, previousId) {
  const formatters = new Map([...cities.map(city => [city.slug, city.timeZone]), ["online", "UTC"]]
    .map(([city, timeZone]) => [city, new Intl.DateTimeFormat("sv-SE", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    })]));
  const formatDay = (city, time) => formatters.get(city).format(time);
  const approved = new Set();
  const eligible = [];
  for (const { id, city, startDate, url: input } of records) {
    if (!Number.isSafeInteger(id) || id < 1 || !formatters.has(city) ||
        typeof startDate !== "string" || !/^\d{4}-\d\d-\d\d$/.test(startDate)) continue;
    const date = Date.parse(`${startDate}T00:00:00Z`);
    if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== startDate) continue;
    const url = eventUrl(input);
    if (!url || isDirectMeetingUrl(url) || approved.has(id)) continue;
    approved.add(id);
    if (startDate < formatDay(city, now) || date > now + 366 * day) continue;
    eligible.push({ id, city, startDate, url });
  }
  eligible.sort((first, second) => first.id - second.id);
  const offset = Math.max(0, eligible.findIndex(record => record.id > previousId));
  const batch = [...eligible.slice(offset), ...eligible.slice(0, offset)].slice(0, submissionLimit);
  return { approved, batch, cursor: batch.at(-1)?.id ?? previousId, formatDay };
}

async function readSubmission(submission, context, formatDay) {
  if (!context.publishableUrl(submission)) return [];
  const page = await context.fetchPage(submission.url);
  if (!context.publishableUrl(page) || isDirectMeetingUrl(page.url)) return [];
  const destination = new URL(page.url);
  const matches = new Map();
  // The registration page itself must describe the event. A calendar's links,
  // organizer defaults, and manually confirmed dates are insufficient here.
  for (const event of extractEvents(page, { ...context, detail: true })) {
    const city = event.city ?? "online";
    if (!matchesEventPage(event, destination) || !context.publishableUrl(event) || city !== submission.city ||
        !activeStatuses.has(event.status) || Date.parse(event.end ?? event.start) < context.now ||
        (event.startDate ?? formatDay(city, Date.parse(event.start))) !== submission.startDate ||
        restrictedSubmission.test(`${event.title} ${event.description ?? ""}`)) continue;
    matches.set(event.id, event);
  }
  return matches.size === 1 ? [...matches.values()] : [];
}

async function discover(knownEvents, context, config, rotation, coverageCursor, strategyYield) {
  const groups = [];
  const checks = [];
  const collect = async (provider, city, kind, label, work, strategy) => {
    const urls = await withSource(label, work);
    const check = {
      provider, city, kind, strategy, available: urls !== null, candidates: 0, netNew: 0, netNewByCity: {},
    };
    checks.push(check);
    if (urls) groups.push({ urls, check });
  };
  if (config.xToken) {
    // Include known organizers in the first query without adding another paid search.
    const count = Math.max(4, Math.ceil(context.cities.length / 7));
    for (let index = 0; index < count && index < context.cities.length; index++) {
      const city = context.cities[(rotation * count + index) % context.cities.length];
      const query = socialQuery(city, index === 0 ? config.xOrganizers : []);
      await collect("x", city.slug, "baseline", `X search for ${city.slug}`, () => socialSearch(query, config.xToken));
    }
  }
  if (config.braveKey) {
    const targets = planCoverageSearches(context.cities, knownEvents, context.now, coverageCursor, config.lowCoverageQueries ?? 4);
    coverageCursor = targets.cursor;
    const places = [...context.cities, { slug: "online", place: "online virtual United States" }];
    let requests = 0;
    const search = async (city, index, kind) => {
      const place = city.place ?? `"${city.name}" ${city.state}`;
      const baseline = (rotation + index) % webStrategies.length;
      const strategy = kind === "coverage" ? coverageStrategy(strategyYield, city.slug, baseline) : baseline;
      // This cadence also works with the one-request-per-second tier.
      if (requests++) await pause(1100);
      await collect("brave", city.slug, kind, `web search for ${place}`,
        () => webSearch(place, strategy, rotation + index + Number(kind === "coverage"), config, context.now),
        webStrategies[strategy].name);
    };
    for (const [index, city] of places.entries()) await search(city, index, "baseline");
    for (const { city, index } of targets.selected) {
      await search(city, index, "coverage");
    }
  }
  const candidates = buildCandidates(groups, knownEvents, context.sourceUrls, config.maxDiscoveryPages, rotation);
  const batches = await boundedMap(candidates, config.concurrency, async ({ url, check }) => {
    check.candidates++;
    const records = await withSource(`discovery at ${new URL(url).hostname}`, () => readDetails(url, context));
    return { check, records };
  });
  return { batches, checks, coverageCursor, answered: groups.length, candidates: candidates.length };
}

export async function runCrawl(previous, config) {
  const now = Date.now();
  const activeSources = config.sources.filter(source => !source.expiresAt || Date.parse(source.expiresAt) >= now);
  const preferredSources = new Map(activeSources.flatMap(source => (source.replaces ?? []).map(url => [eventUrl(url), source])));
  const excludedEventUrls = new Set(activeSources.flatMap(source => (source.excludedEvents ?? []).map(url => eventUrl(url))));
  const sourceUrls = new Set([...activeSources.map(source => eventUrl(source.url)), ...excludedEventUrls]);
  const restrictedRegistrations = new Set();
  const publishableUrl = event => !excludedEventUrls.has(event.url) && !preferredSources.has(event.url) && !restrictedRegistrations.has(event.url);
  const context = { cities: config.cities, now, preferredSources, excludedEventUrls, restrictedRegistrations, sourceUrls, publishableUrl, fetchPage: makeCrawler(config.crawlerOptions) };
  const interval = config.discoveryIntervalMinutes * 60_000;
  const due = (config.braveKey || config.xToken) &&
    (!previous.lastDiscoveryAt || now - Date.parse(previous.lastDiscoveryAt) >= interval);
  const submissionPlan = planSubmissions(config.submittedEvents ?? [], config.cities, now, previous.submissionCursor ?? 0);

  const datedOccurrences = new Set(activeSources.filter(source => source.occurrenceLink).map(source => eventUrl(source.url)));
  const nearTerm = previous.events.filter(event => !event.reviewedSubmissionId && publishableUrl(event) &&
    !datedOccurrences.has(event.url) && Date.parse(event.end ?? event.start) >= now &&
    Date.parse(event.start) <= now + 7 * 86_400_000)
    .sort((first, second) => first.checkedAt.localeCompare(second.checkedAt))
    .slice(0, config.maxRecheckPages);
  const calendars = await boundedMap(activeSources, config.concurrency, source =>
    withSource(source.name, () => readSource(source, context))
  );
  const submissionPages = new Map();
  const submissionContext = { ...context, fetchPage: url => {
    if (!submissionPages.has(url)) submissionPages.set(url, context.fetchPage(url));
    return submissionPages.get(url);
  } };
  const submitted = await boundedMap(submissionPlan.batch, config.concurrency, submission =>
    withSource("reviewed submission", () => readSubmission(submission, submissionContext, submissionPlan.formatDay))
  );
  const verifiedSubmissions = new Map();
  for (const [index, records] of submitted.entries()) {
    if (records !== null) verifiedSubmissions.set(submissionPlan.batch[index].id, records[0] ?? null);
  }
  const submissionEvents = [...verifiedSubmissions].flatMap(([reviewedSubmissionId, event]) =>
    event ? [{ ...event, reviewedSubmissionId }] : []);
  const missingConfirmations = new Set(activeSources.flatMap((source, index) =>
    source.confirmedEvent && calendars[index]?.length === 0 ? [source.url] : []));
  const approvalRetained = previous.events.filter(event => {
    const { reviewedSubmissionId } = event;
    if (!reviewedSubmissionId) return true;
    if (verifiedSubmissions.has(reviewedSubmissionId)) {
      const verified = verifiedSubmissions.get(reviewedSubmissionId);
      return verified && mergeEvents([event], [verified], now, config.cities).length === 1;
    }
    if (!config.submittedEvents || submissionPlan.approved.has(reviewedSubmissionId)) return true;
    return Date.parse(event.end ?? event.start) < now;
  });
  const retained = approvalRetained.filter(event => publishableUrl(event) && !missingConfirmations.has(event.confirmationSource));
  const calendarEvents = calendars.flatMap(result => result ?? []).filter(event => !restrictedRegistrations.has(event.url));
  const knownEvents = due ? mergeEvents(retained, [...calendarEvents, ...submissionEvents], now, config.cities) : null;
  const strategyYield = loadStrategyYield(previous.braveStrategyYield, config.cities);
  const discovered = due
    ? await discover(knownEvents, context, config, previous.rotation ?? 0, previous.coverageCursor ?? 0, strategyYield)
    : null;
  const rechecked = await boundedMap(nearTerm, config.concurrency, event =>
    withSource(`recheck at ${new URL(event.url).hostname}`, () => readDetails(event.url, {
      ...context,
      source: { city: event.city, name: event.organizer },
    }))
  );
  const calendarCount = calendars.filter(result => result !== null).length;
  const recheckCount = rechecked.filter(result => result !== null).length;
  const checked = calendarCount + recheckCount + verifiedSubmissions.size + (discovered?.answered ?? 0);
  if (!checked) {
    const changed = approvalRetained.length !== previous.events.length || submissionPlan.cursor !== (previous.submissionCursor ?? 0);
    return {
      state: changed ? { ...previous, events: approvalRetained, submissionCursor: submissionPlan.cursor } : previous,
      checked,
    };
  }

  const recheckedEvents = rechecked.flatMap(result => result ?? []);
  const independentEvents = mergeEvents(retained, [
    ...calendarEvents,
    ...(discovered?.batches ?? []).flatMap(batch => batch.records ?? []),
    ...recheckedEvents,
  ], now, config.cities);
  const independentIds = new Set(independentEvents.filter(event => !event.reviewedSubmissionId).map(event => event.id));
  const events = mergeEvents(independentEvents, submissionEvents, now, config.cities).map(event => {
    if (!event.reviewedSubmissionId || !independentIds.has(event.id)) return event;
    const { reviewedSubmissionId, ...independentEvent } = event;
    return independentEvent;
  });
  const priorSources = new Map((previous.sourceChecks ?? []).map(check => [check.sourceId, check]));
  const sourceChecks = activeSources.map((source, index) => ({
    city: source.city, alsoCovers: source.alsoCovers, name: source.name, url: source.url, format: source.format ?? "html",
    sourceId: JSON.stringify([source.url, source.city, source.name, source.format ?? "html", source.eventLinkPath ?? null,
      ...(source.eventLinkTargets ? [source.eventLinkTargets] : [])]),
    available: calendars[index] !== null,
    upcoming: calendars[index] ? new Set(calendars[index].filter(event => Date.parse(event.end ?? event.start) >= now).map(event => event.id)).size : 0,
    netNew: 0, netNewByCity: {},
  }));
  const recheckYield = { netNew: 0, netNewByCity: {} };
  const cityChecks = countYield(previous.events, events, [
    ...sourceChecks.map((check, index) => ({ check, records: calendars[index] })),
    ...(discovered?.batches ?? []),
    { check: recheckYield, records: recheckedEvents },
  ], config.cities, now);
  for (const check of sourceChecks) {
    const prior = priorSources.get(check.sourceId);
    check.successfulChecks = priorTotal(prior?.successfulChecks) + Number(check.available);
    check.totalNetNew = priorTotal(prior?.totalNetNew) + check.netNew;
  }
  recordStrategyYield(strategyYield, discovered?.checks ?? []);

  const state = {
    events,
    generatedAt: new Date(now).toISOString(),
    lastDiscoveryAt: discovered?.answered ? new Date(now).toISOString() : previous.lastDiscoveryAt ?? null,
    rotation: (previous.rotation ?? 0) + (discovered?.answered ? 1 : 0),
    coverageCursor: discovered?.coverageCursor ?? previous.coverageCursor ?? 0,
    ...(config.submittedEvents ? { submissionCursor: submissionPlan.cursor } : {}),
    sourceChecks,
    cityChecks,
    discoveryChecks: discovered?.checks ?? previous.discoveryChecks ?? [],
    braveStrategyYield: [...strategyYield.values()],
    recheckYield,
  };
  return {
    state, checked, calendarCount, recheckCount, candidates: discovered?.candidates ?? 0,
  };
}
