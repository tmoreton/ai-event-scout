import { createHash } from "node:crypto";
import { eventUrl } from "./http.mjs";
import { isDirectMeetingUrl, stripDirectMeetingLinks } from "./public-events.mjs";

const day = 86_400_000;
const htmlEntities = { amp: "&", quot: '"', apos: "'", nbsp: " ", lt: "<", gt: ">" };
const aliases = {
  "new-york": ["new york city", "nyc", "brooklyn", "manhattan", "queens", "bronx", "the bronx", "staten island"],
  "los-angeles": ["hollywood", "venice", "playa vista", "westwood", "woodland hills"],
  "san-francisco": ["sf"],
  "washington": ["washington dc", "district of columbia"],
  "washington-dc": ["washington dc", "washington d c", "district of columbia"],
  "nashville": ["nashville davidson"],
};

function plain(value, limit = 160) {
  if (typeof value !== "string") return null;
  const text = value.replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]\n]*\](?:\([^\n]*?\)|\[[^\]\n]*\])?(?:\{: [^}\n]*\})?/g, " ")
    .replace(/\\([\\`*_{}\[\]()#+\-.!|>])/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, key) => {
      if (!key.startsWith("#")) return htmlEntities[key.toLowerCase()] ?? entity;
      const number = /^#x/i.test(key) ? Number.parseInt(key.slice(2), 16) : Number(key.slice(1));
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : entity;
    })
    .replace(/[\x00-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length <= limit ? text : `${text.slice(0, limit - 1).trimEnd()}…`;
}

function key(value) {
  return (value ?? "").normalize("NFKD").replace(/\p{Mark}/gu, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function schemaName(value) {
  return typeof value === "string" ? value.split(/[/:#]/).at(-1) : "";
}

function typed(value, test) {
  return [value?.["@type"]].flat().some(type => test(schemaName(type)));
}

function time(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d)(?:\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/.exec(value);
  if (!match) return null;
  const [, year, month, date, hour, minute, second = "00", zone] = match;
  if (+year < 2000 || +year > 2100 || +hour > 23 || +minute > 59 || +second > 59) return null;
  const calendarDate = new Date(Date.UTC(+year, +month - 1, +date));
  if (calendarDate.getUTCDate() !== +date || calendarDate.getUTCMonth() !== +month - 1) return null;
  if (zone !== "Z") {
    const offsetHour = Number(zone.slice(1, 3));
    const offsetMinute = Number(zone.slice(4));
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) return null;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

function dayOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value)) return null;
  const parsed = time(`${value}T00:00:00Z`);
  return parsed?.startsWith(value) ? value : null;
}

function dayStart(date, timeZone) {
  const reference = new Date(`${date}T00:00:00Z`);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(reference).find(part => part.type === "timeZoneName").value.slice(3);
  return new Date(`${date}T00:00:00${offset || "Z"}`).toISOString();
}

function dayEnd(date, timeZone) {
  const nextDate = new Date(Date.parse(date) + day).toISOString().slice(0, 10);
  return new Date(Date.parse(dayStart(nextDate, timeZone)) - 1).toISOString();
}

function postalAddress(value) {
  if (typeof value !== "string") return value;
  return value.trim().match(/^(?<streetAddress>.+),\s*(?<addressLocality>[^,]+),\s*(?<addressRegion>[A-Z]{2})(?:\s+(?<postalCode>\d{5}(?:-\d{4})?))?(?:,\s*(?<addressCountry>US|USA|United States(?: of America)?))?$/i)?.groups;
}

function cityFor(address, cities, expectedCities) {
  const locality = key(plain(address?.addressLocality));
  if (!locality) return null;
  const country = key(plain(address?.addressCountry?.name ?? address?.addressCountry));
  if (country && !["us", "usa", "united states", "united states of america"].includes(country)) return null;
  const region = key(plain(address?.addressRegion));
  const candidates = cities.filter(city => {
    // A chapter URL confirms the state when the source provides only its city's name.
    const state = city.stateName ?? stateLabels[city.state] ?? city.state;
    return region ? region === key(city.state) || region === key(state) : expectedCities.includes(city.slug);
  });
  return candidates.find(city => key(city.name) === locality) ??
    candidates.find(city => aliases[city.slug]?.includes(locality)) ??
    (region ? candidates.find(city => city.metroLocalities?.some(name => key(name) === locality)) : null) ?? null;
}

const stateLabels = {
  AZ: "Arizona", CA: "California", CO: "Colorado", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", IL: "Illinois", IN: "Indiana", LA: "Louisiana",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MO: "Missouri", NC: "North Carolina", NV: "Nevada",
  NY: "New York", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  TN: "Tennessee", TX: "Texas", UT: "Utah", WA: "Washington",
};

function eventPlace(raw, cities, source) {
  const locations = [raw.location].flat().filter(location => location && typeof location === "object");
  const mode = schemaName(raw.eventAttendanceMode);
  const virtual = locations.some(location => typed(location, type => type === "VirtualLocation"));
  if (mode === "OnlineEventAttendanceMode" || schemaName(raw.eventStatus) === "EventMovedOnline" ||
      (virtual && locations.length === 1 && mode !== "MixedEventAttendanceMode")) {
    return { city: null, format: "online", venue: null };
  }
  for (const location of locations) {
    const rawAddress = postalAddress(location.address);
    const city = cityFor(rawAddress, cities, [source?.city, ...(source?.alsoCovers ?? [])]);
    if (!city) continue;
    const streetAddress = plain(rawAddress.streetAddress);
    if (/^https?:\/\//i.test(streetAddress ?? "")) continue;
    const address = Object.fromEntries(Object.entries({
      streetAddress,
      addressLocality: plain(rawAddress.addressLocality),
      addressRegion: city.state,
      postalCode: plain(rawAddress.postalCode, 24),
      addressCountry: "US",
    }).filter(([, value]) => value));
    return {
      city: city.slug,
      format: mode === "MixedEventAttendanceMode" || virtual ? "hybrid" : "in-person",
      venue: plain(location.name),
      address,
    };
  }
  if (locations.some(location => /^(online|virtual)( event)?$/i.test(plain(location.name)))) {
    return { city: null, format: "online", venue: null };
  }
  return null;
}

function priceFor(raw) {
  const offers = [raw.offers].flat().filter(offer => offer && typeof offer === "object");
  const amounts = offers.map(offer => {
    const amount = offer.lowPrice ?? offer.price;
    if ((typeof amount !== "number" && typeof amount !== "string") || !/^\d+(?:\.\d{1,2})?$/.test(String(amount))) return null;
    return { amount: Number(amount), currency: plain(offer.priceCurrency, 3)?.toUpperCase() };
  }).filter(Boolean);
  if (amounts.some(offer => offer.amount === 0) || raw.isAccessibleForFree === true) return "Free";
  if (!amounts.length) return null;
  if (amounts.every(offer => offer.currency === "USD")) {
    const amount = Math.min(...amounts.map(offer => offer.amount));
    const dollars = new Intl.NumberFormat("en-US", {
      style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0,
    }).format(amount);
    return amounts.length > 1 ? `From ${dollars}` : dollars;
  }
  return "Paid";
}

function categoryFor(raw, title, format) {
  const description = key(`${schemaName([raw["@type"]].flat()[0])} ${title}`);
  if (/\b(hackathon|hack day|hackfest)\b/.test(description)) return "Hackathon";
  if (/\b(conference|summit|expo|convention|symposium)\b/.test(description)) return "Conference";
  if (/\b(workshop|bootcamp|training|build night)\b/.test(description)) return "Workshop";
  if (/\b(webinar)\b/.test(description) || format === "online") return "Webinar";
  if (/\b(meetup|networking|tinkerers|demo night|community)\b/.test(description)) return "Meetup";
  return "Other";
}

const statuses = {
  EventCancelled: "cancelled", EventPostponed: "postponed",
  EventRescheduled: "rescheduled", EventScheduled: "scheduled", EventMovedOnline: "scheduled",
};

const aiTopic = /\b(a\.?i|artificial intelligence|machine learning|deep learning|llms?|large language models?|generative models?|genai|agentic|mlops|rag|chatgpt|openai|claude code|computer vision|neural nets?|neural networks?|foundation models?)\b/i;

export function isAiTopic(value) {
  return aiTopic.test(value);
}

function normalize(raw, inheritedUrl, page, context) {
  const title = plain(raw.name);
  if (!title || /\b(?:members[ -]only|invit(?:e|ation)[ -]only|private (?:dinner|event))\b|\(tentative\)/i.test(title)) return null;
  const place = eventPlace(raw, context.cities, context.source);
  if (!place) return null;
  const startDate = dayOnly(raw.startDate);
  const endDate = dayOnly(raw.endDate);
  const previousDate = dayOnly(raw.previousStartDate);
  const zone = context.cities.find(city => city.slug === place.city)?.timeZone ?? "UTC";
  const start = startDate ? dayStart(startDate, zone) : time(raw.startDate);
  const end = (endDate || (startDate && !raw.endDate)) ? dayEnd(endDate || startDate, zone) : time(raw.endDate);
  if (!start || (raw.endDate && !end) || (end && end < start)) return null;
  if (Date.parse(end ?? start) < context.now - 30 * day || Date.parse(start) > context.now + 365 * day) return null;
  if (Date.parse(start) < context.now - 30 * day && /\b(?:weekly|monthly|recurring)\b/i.test(title)) return null;
  if (context.source?.occurrenceLink && (page.url !== eventUrl(context.source.url) || Date.parse(end ?? start) - Date.parse(start) > 7 * day)) return null;

  const description = plain(stripDirectMeetingLinks(raw.description), 440);
  if ((!context.source || context.source.requireAiTopic) && !isAiTopic(`${title} ${description ?? ""}`)) return null;

  const url = context.source?.occurrenceLink ? page.url
    : eventUrl(raw.url ?? inheritedUrl ?? raw["@id"] ?? (context.detail ? page.url : null), page.url);
  if (!url || isDirectMeetingUrl(url)) return null;
  if (context.source && !context.detail && new URL(url).hostname !== new URL(page.url).hostname) return null;
  if (context.detail && new URL(url).hostname !== new URL(page.url).hostname) return null;
  const organizer = plain([raw.organizer].flat()[0]?.name ?? raw.organizer ?? context.source?.name);
  const status = raw.eventStatus ? statuses[schemaName(raw.eventStatus)] : "scheduled";
  if (!status) return null;
  const previousStart = previousDate ? dayStart(previousDate, zone) : time(raw.previousStartDate);
  const id = createHash("sha256").update(`${url}\n${start}`).digest("hex").slice(0, 20);
  return {
    id, title, start, end, ...place, organizer, url, description,
    category: context.source?.category ?? categoryFor(raw, `${title} ${organizer ?? ""}`, place.format),
    status,
    price: priceFor(raw),
    checkedAt: new Date(context.now).toISOString(),
    direct: Boolean(context.detail),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    ...(previousStart ? { previousStart } : {}),
    ...(previousDate ? { previousDate } : {}),
  };
}

export function extractEvents(page, context) {
  const results = [];
  const script = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  for (const [, attributes, source] of page.html.matchAll(script)) {
    if (!/\btype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=\s|$))/i.test(attributes)) continue;
    if (source.length > 1_500_000) continue;
    let root;
    try {
      root = JSON.parse(source);
    } catch {
      continue;
    }
    const stack = [{ node: root, depth: 0, url: null }];
    let nodes = 0;
    while (stack.length && nodes++ < 2000) {
      const { node, depth, url } = stack.pop();
      if (!node || typeof node !== "object" || depth > 24) continue;
      if (typed(node, type => /Event$/.test(type))) {
        const record = normalize(node, url, page, context);
        if (record) results.push(record);
        continue;
      }
      const children = Array.isArray(node) ? node : Object.values(node);
      const inherited = typed(node, type => type === "ListItem") ? node.url ?? url : url;
      for (const child of children) {
        if (typeof child === "object" && child !== null) stack.push({ node: child, depth: depth + 1, url: inherited });
      }
    }
  }
  return results;
}

export function extractConfirmedEvent(page, context) {
  const { source } = context;
  const record = source?.confirmedEvent;
  if (!record) return [];
  const text = plain(page.html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " "), Infinity)?.toLowerCase();
  if (!text || !record.evidence.every(value => text.includes(value.toLowerCase()))) return [];
  const event = normalize({
    "@type": "Event",
    name: source.name,
    startDate: record.startDate,
    endDate: record.endDate,
    description: record.description,
    organizer: record.organizer,
    location: { "@type": "Place", name: record.venue, address: record.address },
    eventAttendanceMode: record.hybrid ? "MixedEventAttendanceMode" : "OfflineEventAttendanceMode",
    url: page.url,
  }, null, page, { ...context, detail: true });
  return event ? [{ ...event, confirmationSource: source.url }] : [];
}

function sameStart(first, second, cities) {
  if (first.start === second.start) return true;
  if (first.city !== second.city || Boolean(first.startDate) === Boolean(second.startDate)) return false;
  const dayEvent = first.startDate ? first : second;
  const exactEvent = first.startDate ? second : first;
  const zone = cities.find(city => city.slug === dayEvent.city)?.timeZone ?? "UTC";
  return exactEvent.start >= dayEvent.start && exactEvent.start <= dayEnd(dayEvent.startDate, zone);
}

function occurrenceTitle(value) {
  return key(value?.replace(/^(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,\s*\d{4})?\s*[-–—|:]\s*/i, ""));
}

function streetKey(event) {
  const street = event.address?.streetAddress?.split(",")[0];
  return /^\d+\s/.test(street ?? "") ? key(street) : "";
}

function sameOnlineAgenda(first, second) {
  return first.format === "online" && second.format === "online" && first.start === second.start &&
    first.end && first.end === second.end && occurrenceTitle(first.title) === occurrenceTitle(second.title) &&
    first.description?.length >= 120 && key(first.description) === key(second.description);
}

function sameOccurrence(first, second, cities) {
  if (first.city !== second.city || !sameStart(first, second, cities) || occurrenceTitle(first.title) !== occurrenceTitle(second.title)) return false;
  if (sameOnlineAgenda(first, second)) return true;
  const market = cities.find(city => city.slug === first.city);
  const locality = key(first.address?.addressLocality);
  const secondLocality = key(second.address?.addressLocality);
  if (locality && secondLocality && locality !== secondLocality &&
      market?.metroLocalities?.some(name => [locality, secondLocality].includes(key(name)))) return false;
  const organizer = key(first.organizer).replace(/ events$/, "");
  const sameOrganizer = organizer && organizer === key(second.organizer).replace(/ events$/, "");
  const venue = key(first.venue);
  const secondVenue = key(second.venue);
  const street = streetKey(first);
  const secondStreet = streetKey(second);
  if (street && secondStreet && street !== secondStreet) return false;
  const sharedVenue = venue && venue !== "private venue" && venue === secondVenue;
  if (sharedVenue) return true;
  if (!sameOrganizer) return false;
  return !venue || !secondVenue || [venue, secondVenue].includes("private venue") ||
    (street && street === secondStreet) || (first.start === second.start && first.end && first.end === second.end);
}

function knownUrls(event) {
  return [event.url, ...(event.aliases ?? [])];
}

export function mergeEvents(previous, discovered, now, cities = []) {
  const merged = previous.filter(event => Date.parse(event.end ?? event.start) >= now - 30 * day);
  for (const event of discovered) {
    let index = merged.findIndex(old => knownUrls(old).includes(event.url) &&
      (sameStart(old, event, cities) || old.start === event.previousStart ||
        (old.status === "rescheduled" && old.previousStart === event.start && event.status === "scheduled") ||
        (event.status === "rescheduled" && old.previousStart && old.previousStart === event.previousStart)));
    if (index < 0) index = merged.findIndex(old => sameOccurrence(old, event, cities));
    if (index < 0) {
      // Import upcoming events only; past records remain available from earlier runs.
      if (Date.parse(event.end ?? event.start) >= now) merged.push(event);
      continue;
    }
    const old = merged[index];
    // Avoid allowing a secondary calendar's stale selected time to undo an explicit reschedule.
    if (old.status === "rescheduled" && old.previousStart === event.start && event.status === "scheduled") continue;
    const urls = [...new Set([...knownUrls(old), event.url])].slice(0, 6);
    if (old.url !== event.url && sameOnlineAgenda(old, event)) {
      merged[index] = { ...old, aliases: urls.slice(1) };
      continue;
    }
    if (old.url !== event.url && old.status === event.status && old.description && !event.description &&
        !(old.startDate && !event.startDate)) {
      merged[index] = { ...old, aliases: urls.slice(1) };
      continue;
    }
    if (event.startDate && !old.startDate && old.status === event.status && sameStart(old, event, cities)) {
      merged[index] = { ...old, aliases: urls.slice(1) };
      continue;
    }
    if (!event.direct && (old.direct && old.status === event.status ||
      old.status !== "scheduled" && event.status === "scheduled")) {
      merged[index] = { ...old, aliases: urls.slice(1) };
      continue;
    }
    merged[index] = { ...event, id: old.id, url: old.url, aliases: urls.slice(1) };
  }
  return merged.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}
