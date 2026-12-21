import { access, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { publicEvents } from '../backend/public-events.mjs';
import { currentWeek, makeCalendar, occursInWeek } from './calendar.mjs';
import { renderPage } from './view.mjs';

const root = new URL('../', import.meta.url);
const output = join(import.meta.dirname, '..', 'dist');
const now = new Date();
const maxSnapshotBytes = 16 * 1024 * 1024;
const supportedStatuses = new Set(['scheduled', 'rescheduled', 'postponed', 'cancelled']);
const activeStatuses = new Set(['scheduled', 'rescheduled']);
const schemaStatuses = {
  scheduled: 'EventScheduled',
  rescheduled: 'EventRescheduled',
  postponed: 'EventPostponed',
  cancelled: 'EventCancelled',
};

function httpUrl(value) {
  const url = URL.parse(value);
  return url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
}

function readSiteUrl() {
  if (!process.env.PUBLIC_SITE_URL) return null;
  const url = httpUrl(process.env.PUBLIC_SITE_URL);
  if (!url || url.search || url.hash) throw new Error('PUBLIC_SITE_URL must be the full published site URL');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

function readSubmissionUrl() {
  if (!process.env.EVENT_SUBMISSION_URL?.trim()) return null;
  const url = httpUrl(process.env.EVENT_SUBMISSION_URL.trim());
  const loopback = url && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!url || url.search || url.hash || (url.protocol !== 'https:' && !loopback)) {
    throw new Error('EVENT_SUBMISSION_URL must be a public HTTPS endpoint or HTTP on loopback for development, without credentials, query, or fragment');
  }
  return url.href;
}

function readSubmissionEmail() {
  const value = process.env.EVENT_SUBMISSION_EMAIL;
  const address = value?.trim();
  if (!address) return null;
  const mailbox = /^([a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
  const local = mailbox.exec(address)?.[1];
  if (/[\r\n]/.test(value) || address.length > 254 || !local || local.length > 64) {
    throw new Error('EVENT_SUBMISSION_EMAIL must be a single public email address');
  }
  return address;
}

async function readSnapshot() {
  if (process.env.EVENT_API_URL) {
    const url = httpUrl(process.env.EVENT_API_URL);
    if (!url || (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
      throw new Error('EVENT_API_URL must use HTTPS or point to a local preview');
    }
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`Snapshot endpoint returned HTTP ${response.status}`);
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      if (bytes > maxSnapshotBytes) throw new Error('Snapshot response exceeds 16 MB');
      chunks.push(chunk);
    }
    let snapshot;
    try {
      snapshot = JSON.parse(Buffer.concat(chunks));
    } catch {
      throw new Error('Snapshot endpoint returned invalid JSON');
    }
    if (!snapshot?.generatedAt) throw new Error('Backend has yet to publish its first snapshot');
    return snapshot;
  }
  const path = process.env.EVENT_SNAPSHOT_FILE || new URL('data/snapshot.json', root);
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (process.env.EVENT_SNAPSHOT_FILE || error.code !== 'ENOENT') throw error;
    return { generatedAt: null, events: [] };
  }
}

function isTimestamp(value) {
  return typeof value === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));
}

function isDateOnly(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
}

function validateSnapshot(snapshot, citiesBySlug) {
  if (!snapshot || !Array.isArray(snapshot.events) || (snapshot.generatedAt !== null && !isTimestamp(snapshot.generatedAt))) {
    throw new Error('Snapshot must contain generatedAt and an events array');
  }

  const ids = new Set();
  for (const [index, event] of snapshot.events.entries()) {
    if (!event || typeof event.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,150}$/.test(event.id) || ids.has(event.id)) {
      throw new Error(`Invalid or duplicate ID at snapshot event ${index + 1}`);
    }
    ids.add(event.id);
    if (typeof event.title !== 'string' || !event.title.trim() || !httpUrl(event.url) ||
        !isTimestamp(event.start) || !isTimestamp(event.checkedAt) || !supportedStatuses.has(event.status) ||
        !['in-person', 'hybrid', 'online'].includes(event.format) ||
        (event.city === null ? event.format !== 'online' : !citiesBySlug.has(event.city)) ||
        (event.description != null && typeof event.description !== 'string') ||
        [event.startDate, event.endDate, event.previousDate].some(date => date != null && !isDateOnly(date)) ||
        (event.startDate && event.endDate && event.endDate < event.startDate) ||
        (event.previousStart != null && !isTimestamp(event.previousStart)) ||
        (event.end != null && (!isTimestamp(event.end) || Date.parse(event.end) < Date.parse(event.start)))) {
      throw new Error(`Invalid fields for snapshot event ${event.id}`);
    }
  }
}

function eventMarkup(event, canonical) {
  const a = event.address;
  if (event.format === 'online' || !a?.streetAddress || !a.addressLocality || !a.addressRegion) return null;

  const place = {
    '@type': 'Place',
    name: event.venue || a.streetAddress,
    address: {
      '@type': 'PostalAddress',
      streetAddress: a.streetAddress,
      addressLocality: a.addressLocality,
      addressRegion: a.addressRegion,
      addressCountry: a.addressCountry || 'US',
      ...(a.postalCode && { postalCode: a.postalCode }),
    },
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    ...(canonical && { url: canonical }),
    ...(event.description && { description: event.description }),
    startDate: event.startDate || event.start,
    ...((event.endDate || (!event.startDate && event.end)) && { endDate: event.endDate || event.end }),
    ...(event.status === 'rescheduled' && isTimestamp(event.previousStart) && { previousStartDate: event.previousDate || event.previousStart }),
    eventStatus: `https://schema.org/${schemaStatuses[event.status]}`,
    eventAttendanceMode: `https://schema.org/${event.format === 'hybrid' ? 'Mixed' : 'Offline'}EventAttendanceMode`,
    location: place,
    ...(event.organizer && { organizer: { '@type': 'Organization', name: event.organizer } }),
  };
}

function escapeXml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

const cities = JSON.parse(await readFile(new URL('data/cities.json', root), 'utf8'));
const citiesBySlug = new Map(cities.map(city => [city.slug, city]));
const siteUrl = readSiteUrl();
const submissionUrl = readSubmissionUrl();
const submissionEmail = submissionUrl ? null : readSubmissionEmail();
const snapshot = await readSnapshot();
validateSnapshot(snapshot, citiesBySlug);
snapshot.events = publicEvents(snapshot.events);
const ongoing = event => Date.parse(event.end || event.start) >= now.getTime();
const listed = event => ongoing(event) && activeStatuses.has(event.status);
const upcoming = snapshot.events.filter(listed);
upcoming.sort((first, second) => Date.parse(first.start) - Date.parse(second.start) || first.title.localeCompare(second.title));

const assets = [
  'styles.css', 'client.js', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png',
  'fonts/scout-pixel.woff', 'fonts/OFL-Bitcount.txt',
  ...cities.map(city => `cities/${city.slug}.png`),
];
await Promise.all(assets.map(file => access(new URL(file, import.meta.url))));

await rm(output, { recursive: true, force: true });
await mkdir(join(output, 'fonts'), { recursive: true });

const sitemap = [];

async function writePage(route, { title, description, kind, events = [], city = null, event = null, week = null, indexable = true }) {
  const canonical = siteUrl && kind !== '404' ? new URL(route, siteUrl).href : null;
  const file = route.endsWith('.html') ? join(output, route) : join(output, route, 'index.html');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, renderPage({
    base: siteUrl?.pathname || '/', title, description, kind, canonical,
    robots: indexable ? null : 'noindex, follow', city, cities, event, events, now, week,
    calendar: event && listed(event),
    submissionUrl: kind === 'submit' ? submissionUrl : null,
    submissionEmail: kind === 'submit' ? submissionEmail : null,
    updatedAt: snapshot.generatedAt,
    jsonLd: event && ongoing(event) ? eventMarkup(event, canonical) : null,
  }));
  if (canonical && indexable) sitemap.push(canonical);
}

await writePage('', {
  kind: 'home', events: upcoming,
  title: 'Upcoming AI Events, Meetups & Hackathons | AI Event Scout',
  description: `Find upcoming AI meetups, workshops, hackathons, and conferences across ${cities.length} U.S. cities. Check dates and follow official registration links.`,
});

await writePage('cities/', {
  kind: 'cities', events: upcoming,
  title: 'Find AI Events by City | AI Event Scout',
  description: `Browse upcoming AI meetups, workshops, hackathons, and conferences in ${cities.length} U.S. cities.`,
});

await writePage('submit/', {
  kind: 'submit', indexable: Boolean(submissionUrl || submissionEmail),
  title: 'Submit an AI Event | AI Event Scout',
  description: 'Share a public AI meetup, workshop, hackathon, or conference for review by AI Event Scout.',
});

const week = currentWeek(now);
const thisWeek = upcoming.filter(event => occursInWeek(event, citiesBySlug.get(event.city)?.timeZone ?? 'UTC', week));
await writePage('this-week/', {
  kind: 'week', events: thisWeek, week,
  title: 'AI Events This Week | AI Event Scout',
  description: 'Find upcoming AI meetups, workshops, hackathons, and conferences this week in U.S. cities and online.',
});

const online = upcoming.filter(event => event.format === 'online' || event.format === 'hybrid');
await writePage('online/', {
  kind: 'online', events: online, indexable: online.length > 0,
  title: 'Upcoming Online AI Events & Webinars | AI Event Scout',
  description: 'Find upcoming online AI meetups, workshops, hackathons, and webinars. Check your time zone and follow official registration links.',
});

for (const city of cities) {
  const events = upcoming.filter(event => event.city === city.slug);
  await writePage(`cities/${city.slug}/`, {
    kind: 'city', city, events, indexable: events.length > 0,
    title: `Upcoming AI Events in ${city.name}, ${city.state} | AI Event Scout`,
    description: `Find upcoming AI meetups, workshops, hackathons, and conferences in ${city.name}, ${city.state}, with dates and official registration links.`,
  });
}

for (const event of snapshot.events) {
  const city = citiesBySlug.get(event.city) || null;
  const locality = event.address?.addressLocality ?? city?.name;
  const region = event.address?.addressRegion ?? city?.state;
  const location = event.format === 'online' ? 'online' : `in ${locality}, ${region}`;
  await writePage(`events/${event.id}/`, {
    kind: 'event', event, city, indexable: ongoing(event),
    title: `${event.title} | AI Event Scout`,
    description: `Event details for ${event.title} ${location}. See the date, current status, organizer, and official event link.`,
  });
  if (listed(event)) await writeFile(join(output, 'events', event.id, 'event.ics'), makeCalendar(event, city));
}

await writePage('404.html', {
  kind: '404', indexable: false, title: 'Page not found | AI Event Scout',
  description: 'Return to the AI Event Scout event board.',
});

await Promise.all(assets.map(file => copyFile(new URL(file, import.meta.url), join(output, file))));
await writeFile(join(output, '.nojekyll'), '');

if (siteUrl) {
  const urls = sitemap.map(url => `  <url><loc>${escapeXml(url)}</loc></url>`).join('\n');
  await writeFile(join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  if (siteUrl.pathname === '/') {
    await writeFile(join(output, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap.xml', siteUrl)}\n`);
  }
}

console.log(`Built ${cities.length} city pages and ${snapshot.events.length} event pages (${upcoming.length} upcoming).`);
