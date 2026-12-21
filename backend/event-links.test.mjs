import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import { runCrawl } from "./discover.mjs";

const calendar = "https://calendar.example.test/calendar";
const lumaOrigin = "https://luma.com";
const eventbriteOrigin = "https://www.eventbrite.com";
const cities = [{ slug: "seattle", name: "Seattle", state: "WA", timeZone: "America/Los_Angeles" }];

function eventPage(url, name, { registration = "", ...fields } = {}) {
  const event = {
    "@context": "https://schema.org",
    "@type": "Event",
    name,
    url,
    startDate: new Date(Date.now() + 4 * 86_400_000).toISOString(),
    organizer: { "@type": "Organization", name: "Workshop organizer" },
    location: {
      "@type": "Place",
      name: "Seattle Public Library",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Seattle",
        addressRegion: "WA",
        addressCountry: "US",
      },
    },
    ...fields,
  };
  return `<main><p>${registration}</p></main><script type="application/ld+json">${JSON.stringify(event)}</script>`;
}

function calendarPage(urls) {
  return urls.map(url => `<a href="${url}">Registration</a>`).join("\n");
}

async function crawl(linkRules, fixtures, previousEvents = []) {
  const requested = [];
  const request = async url => {
    requested.push(url.href);
    const fixture = fixtures[url.href];
    const descriptor = typeof fixture === "string" ? { body: fixture } : fixture ?? { statusCode: 404 };
    const response = Readable.from([Buffer.from(descriptor.body ?? "")]);
    response.statusCode = descriptor.statusCode ?? 200;
    response.headers = { "content-type": "text/html", ...descriptor.headers };
    return response;
  };
  const config = {
    cities,
    sources: [{ url: calendar, city: "seattle", name: "Seattle Community Agenda", ...linkRules }],
    concurrency: 2,
    discoveryIntervalMinutes: 1440,
    maxRecheckPages: 24,
    crawlerOptions: { request },
  };
  const { state } = await runCrawl({ generatedAt: null, events: previousEvents }, config);
  return { events: state.events, requested };
}

test("a calendar follows opted-in paths and deduplicates encoded tracking links", async () => {
  const sameOrigin = new URL("/events/campus", calendar).href;
  const external = `${lumaOrigin}/seattle-ai`;
  const wrongPath = `${lumaOrigin}/discover/seattle`;
  const wrongHost = "https://luma.com.example.test/seattle-ai";
  const rules = {
    eventLinkPath: "^/events/[^/]+$",
    eventLinkTargets: { [lumaOrigin]: "^/seattle-[a-z]+$" },
  };
  const { events, requested } = await crawl(rules, {
    [calendar]: calendarPage([
      "/events/campus",
      `${external}?utm_source=calendar&amp;utm_medium=referral`,
      external,
      wrongPath,
      wrongHost,
    ]),
    [sameOrigin]: eventPage(sameOrigin, "Campus AI meetup"),
    [external]: eventPage(external, "Seattle AI workshop"),
  });

  assert.deepEqual(new Set(events.map(event => event.url)), new Set([sameOrigin, external]));
  assert.equal(requested.filter(url => url.startsWith(external)).length, 1);
  assert.ok(requested.includes(external));
  assert.ok(!requested.includes(wrongPath));
  assert.ok(!requested.some(url => new URL(url).hostname === "luma.com.example.test"));
});

test("a calendar with only the legacy link pattern keeps same-origin behavior", async () => {
  const sameOrigin = new URL("/events/campus", calendar).href;
  const external = `${lumaOrigin}/events/seattle-ai`;
  const { events, requested } = await crawl({ eventLinkPath: "^/events/[^/]+$" }, {
    [calendar]: calendarPage([sameOrigin, external]),
    [sameOrigin]: eventPage(sameOrigin, "Campus workshop"),
    [external]: eventPage(external, "Seattle AI workshop"),
  });
  assert.deepEqual(events.map(event => event.url), [sameOrigin]);
  assert.ok(!requested.some(url => new URL(url).origin === lumaOrigin));
});

test("an outbound redirect must stay within the configured target rules", async () => {
  const redirected = `${lumaOrigin}/seattle-approved`;
  const wrongHostLink = `${lumaOrigin}/seattle-foreign`;
  const wrongPathLink = `${lumaOrigin}/seattle-moved`;
  const canonical = `${eventbriteOrigin}/e/ai-workshop`;
  const unapprovedOrigin = "https://redirect.example.test";
  const wrongPath = `${eventbriteOrigin}/organizers`;
  const redirect = location => ({ statusCode: 302, headers: { location } });
  const { events, requested } = await crawl({
    eventLinkTargets: {
      [lumaOrigin]: "^/seattle-[a-z]+$",
      [eventbriteOrigin]: "^/e/[a-z-]+$",
    },
  }, {
    [calendar]: calendarPage([redirected, wrongHostLink, wrongPathLink]),
    [redirected]: redirect(canonical),
    [wrongHostLink]: redirect(`${unapprovedOrigin}/e/ai-workshop`),
    [wrongPathLink]: redirect(wrongPath),
    [canonical]: eventPage(canonical, "Seattle AI workshop"),
  });

  assert.deepEqual(events.map(event => event.url), [canonical]);
  assert.ok(requested.includes(canonical));
  assert.ok(!requested.some(url => new URL(url).origin === unapprovedOrigin));
  assert.ok(!requested.includes(wrongPath));
});

test("outbound details must describe the linked event and a public AI registration", async () => {
  const wrongEvent = `${lumaOrigin}/missing-event`;
  const closed = `${lumaOrigin}/closed-workshop`;
  const invitation = `${lumaOrigin}/limited-dinner`;
  const unrelated = `${lumaOrigin}/painting-class`;
  const noVenue = `${lumaOrigin}/venue-less`;
  const open = `${lumaOrigin}/open-workshop`;
  const { events } = await crawl({
    eventLinkTargets: { [lumaOrigin]: "^/[a-z-]+$" },
  }, {
    [calendar]: calendarPage([wrongEvent, closed, invitation, unrelated, noVenue, open]),
    [wrongEvent]: eventPage(`${lumaOrigin}/sibling-event`, "Related AI meetup"),
    [closed]: eventPage(closed, "Seattle AI meetup", {
      registration: "Registration Closed. This event isn’t accepting registrations.",
    }),
    [invitation]: eventPage(invitation, "Seattle AI leadership dinner", {
      registration: "This is an invitation-only event.",
    }),
    [unrelated]: eventPage(unrelated, "Painting class"),
    [noVenue]: eventPage(noVenue, "AI event with no location", { location: null }),
    [open]: eventPage(open, "Public AI workshop", { registration: "Register for the workshop." }),
  });
  assert.deepEqual(events.map(event => event.url), [open]);
  assert.equal(events[0].organizer, "Workshop organizer");
  assert.equal(events[0].city, "seattle");
});

test("legacy and outbound registrations share the eight-link source limit", async () => {
  const links = Array.from({ length: 12 }, (_, index) => index % 2
    ? `${lumaOrigin}/workshop-${index}`
    : new URL(`/events/workshop-${index}`, calendar).href);
  const fixtures = Object.fromEntries(links.map((url, index) => [url, eventPage(url, `AI workshop ${index}`)]));
  fixtures[calendar] = calendarPage(links);
  const { events, requested } = await crawl({
    eventLinkPath: "^/events/workshop-\\d+$",
    eventLinkTargets: { [lumaOrigin]: "^/workshop-\\d+$" },
  }, fixtures);
  assert.equal(requested.filter(url => links.includes(url)).length, 8);
  assert.equal(events.length, 8);
});

test("a previously listed event is removed when the registration page explicitly closes", async () => {
  const url = `${lumaOrigin}/seattle-ai`;
  const rules = { eventLinkTargets: { [lumaOrigin]: "^/seattle-ai$" } };
  const fixtures = { [calendar]: calendarPage([url]), [url]: eventPage(url, "Seattle AI Workshop") };
  const initial = await crawl(rules, fixtures);
  assert.equal(initial.events.length, 1);

  fixtures[url] = "<main>Registration is closed.</main>";
  const next = await crawl(rules, fixtures, initial.events);
  assert.deepEqual(next.events, []);
});
