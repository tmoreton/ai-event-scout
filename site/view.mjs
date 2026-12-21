const htmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

function escapeJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function externalUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

const formats = { "in-person": "In person", online: "Online", hybrid: "Hybrid" };
function formatDate(value, timeZone, options) {
  return new Intl.DateTimeFormat("en-US", { timeZone, ...options }).format(new Date(value));
}

function dateMarkup(value, timeZone, options) {
  return `<time datetime="${escapeHtml(value)}">${escapeHtml(formatDate(value, timeZone, options))}</time>`;
}

const dateOptions = { weekday: "long", month: "long", day: "numeric", year: "numeric" };
const timeOptions = { hour: "numeric", minute: "2-digit", timeZoneName: "short" };
const refreshOptions = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" };

function cityImageUrl(base, slug) {
  return `${base}cities/${slug}.png`;
}

function brand(base) {
  return `<a class="brand" href="${escapeHtml(base)}"><img class="brand-mark" src="${escapeHtml(base)}favicon-32.png" width="32" height="32" alt=""><span>AI Event Scout</span></a>`;
}

function header(base, kind) {
  return `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    ${brand(base)}
    <nav class="nav" aria-label="Main navigation">
      <a href="${escapeHtml(base)}#events"${kind === "home" ? ' aria-current="page"' : ""}>Events</a>
      <a href="${escapeHtml(base)}this-week/"${kind === "week" ? ' aria-current="page"' : ""}>This Week</a>
      <a href="${escapeHtml(base)}online/"${kind === "online" ? ' aria-current="page"' : ""}>Online</a>
      <a href="${escapeHtml(base)}#cities"${kind === "city" ? ' aria-current="page"' : ""}>Cities</a>
    </nav>
  </div>
</header>`;
}

function footer(base) {
  return `<footer class="site-footer">
  <div class="wrap footer-inner">
    ${brand(base)}
    <p>Times are local for in-person events and UTC for online events.</p>
    <a class="text-link" href="${escapeHtml(base)}#cities">Browse cities <span aria-hidden="true">↗</span></a>
  </div>
</footer>`;
}

function hero({ base, cities, events }) {
  const miami = cities.find(city => city.slug === "miami");
  const miamiEvents = events.filter(event => event.city === miami?.slug).length;
  return `<section class="hero wrap">
  <div class="hero-content">
    <h1>Find your next<br> <em>AI event.</em></h1>
    <p>Meetups, workshops, hackathons, and conferences in your city and online.</p>
    <div class="hero-actions">
      <a class="button" data-event-search-link href="#events">${events.length ? "Search events" : "Browse events"} <span aria-hidden="true">↓</span></a>
      <a class="text-link" href="#cities">Explore cities <span aria-hidden="true">↗</span></a>
    </div>
    <dl class="hero-stats">
      <div><dt>Upcoming events</dt><dd>${events.length}</dd></div>
      <div><dt>U.S. cities</dt><dd>${cities.length}</dd></div>
    </dl>
  </div>
  ${miami ? `<figure class="hero-visual">
    <img class="hero-image" src="${escapeHtml(cityImageUrl(base, miami.slug))}" alt="Pixel-art illustration of the Miami waterfront" width="320" height="188" fetchpriority="high">
    <figcaption class="hero-caption">
      <a class="text-link" href="${escapeHtml(base)}cities/miami/" aria-label="Browse Miami events">Miami, FL <span aria-hidden="true">↗</span></a>
      <span>${miamiEvents} upcoming</span>
    </figcaption>
  </figure>` : ""}
</section>`;
}

function cityDirectory(cities, currentCity, base) {
  const links = cities.map(({ slug, name, state }) => `<li data-directory-city="${escapeHtml(`${name} ${state}`)}"><a class="city-link" href="${escapeHtml(base)}cities/${escapeHtml(slug)}/"${slug === currentCity?.slug ? ' aria-current="page"' : ""}>
    <img class="city-thumb" src="${escapeHtml(cityImageUrl(base, slug))}" alt="" width="320" height="188" loading="lazy" decoding="async">
    <span>${escapeHtml(name)}</span><small>${escapeHtml(state)}</small><i aria-hidden="true">↗</i>
  </a></li>`).join("");
  return `<aside id="cities" class="city-directory" aria-labelledby="cities-heading">
  <h2 id="cities-heading"><span class="section-icon section-icon--cities" aria-hidden="true"></span>Browse by city</h2>
  <form class="city-search" data-city-filter role="search" aria-label="Find a city" hidden>
    <label class="search-field"><span class="sr-only">Find a city</span>
      <span class="search-icon" aria-hidden="true"></span>
      <input type="search" name="city-search" placeholder="Find a city" autocomplete="off">
    </label>
  </form>
  <ul class="city-list">${links}</ul>
  <p class="city-no-matches" data-city-no-matches role="status" hidden>No cities match your search.</p>
</aside>`;
}

function eventStatus(event, now) {
  const status = {
    cancelled: { label: "Cancelled", style: "cancelled" },
    postponed: { label: "Postponed", style: "postponed" },
    rescheduled: { label: "Rescheduled", style: "rescheduled" },
  }[event.status];
  if (status) return status;

  if (Date.parse(event.end ?? event.start) < now.getTime()) {
    return event.end ? { label: "Ended", style: "past" } : { label: "Started", style: "past" };
  }
  return { label: "Scheduled", style: "scheduled" };
}

function statusBadge(event, now) {
  const { label, style } = eventStatus(event, now);
  return `<span class="status status-${style}">${label}</span>`;
}

function eventPlace(event, city) {
  if (event.format === "online") return "Online";
  const locality = event.address?.addressLocality ?? city?.name;
  const region = event.address?.addressRegion ?? city?.state;
  const cityLine = [locality, region].filter(Boolean).join(", ");
  return [...new Set([event.venue, cityLine].filter(Boolean))].join(" · ") || "See organizer";
}

function calendarLink(event, base, inList = false) {
  const label = inList ? `<span class="sr-only"> for ${escapeHtml(event.title)}</span>` : "";
  return `<a class="text-link calendar-link" href="${escapeHtml(base)}events/${escapeHtml(event.id)}/event.ics" download="ai-event-scout-${escapeHtml(event.id)}.ics">Add to calendar${label}</a>`;
}

function eventCard(event, cities, base, now) {
  const city = cities.find(({ slug }) => slug === event.city);
  const zone = city?.timeZone ?? "UTC";
  const href = `${base}events/${event.id}/`;
  const searchValue = [event.title, event.organizer, event.category, formats[event.format], event.venue,
    event.address?.addressLocality, event.address?.addressRegion, city?.name, city?.state]
    .filter(Boolean).join(" ");
  const place = eventPlace(event, city);
  const dateLabel = event.status === "postponed" ? "Original date " : "";
  const calendarDate = event.startDate || event.start;
  const calendarZone = event.startDate ? "UTC" : zone;
  const timing = !event.startDate ? dateMarkup(event.start, zone, timeOptions)
    : event.endDate && event.endDate !== event.startDate ? `Through ${dateMarkup(event.endDate, "UTC", { month: "short", day: "numeric" })}` : "";

  return `<li class="event-card" data-event data-city="${escapeHtml(event.city ?? "online")}" data-format="${escapeHtml(event.format)}" data-free="${event.price === "Free"}" data-search="${escapeHtml(searchValue)}">
    <time class="event-date" datetime="${escapeHtml(calendarDate)}" aria-label="${escapeHtml(dateLabel + formatDate(calendarDate, calendarZone, dateOptions))}">
      <span>${formatDate(calendarDate, calendarZone, { month: "short" })}</span>
      <strong>${formatDate(calendarDate, calendarZone, { day: "numeric" })}</strong>
    </time>
    <div class="event-card-content">
      <p class="event-type">${escapeHtml(event.category)} <span aria-hidden="true">·</span> ${escapeHtml(formats[event.format])}</p>
      <h3><a href="${escapeHtml(href)}">${escapeHtml(event.title)}</a></h3>
      <p class="event-meta">${timing ? `${timing} <span aria-hidden="true">·</span> ` : ""}${escapeHtml(place)}</p>
      ${event.organizer ? `<p class="event-organizer">${escapeHtml(event.organizer)}</p>` : ""}
      ${calendarLink(event, base, true)}
    </div>
    <div class="event-side">
      ${event.status === "scheduled" ? "" : statusBadge(event, now)}
      ${event.price ? `<span class="event-price">${escapeHtml(event.price)}</span>` : ""}
      <span class="event-arrow" aria-hidden="true">↗</span>
    </div>
  </li>`;
}

function filters(events, cities, currentCity) {
  const eventCitySlugs = new Set(events.map(({ city }) => city));
  const pickedCities = cities.filter(({ slug }) => eventCitySlugs.has(slug));
  const involvedFormats = new Set(events.map(({ format }) => format));
  const cityOptions = pickedCities.map(({ slug, name, state }) =>
    `<option value="${escapeHtml(slug)}">${escapeHtml(name)}, ${escapeHtml(state)}</option>`).join("");
  const formatOptions = [...involvedFormats].map((format) =>
    `<option value="${escapeHtml(format)}">${escapeHtml(formats[format])}</option>`).join("");
  const showCities = !currentCity && eventCitySlugs.size > 1;

  return `<form class="event-filters" data-event-filters role="search" aria-label="Browse events" hidden>
    <label class="search-field"><span class="sr-only">Search events</span>
      <span class="search-icon" aria-hidden="true"></span>
      <input id="event-search" type="search" name="search" placeholder="Search events or organizers" autocomplete="off">
    </label>
    ${showCities ? `<label class="select-field"><span class="sr-only">City</span>
      <select name="city"><option value="">All cities</option>${cityOptions}${eventCitySlugs.has(null) ? '<option value="online">Online</option>' : ""}</select></label>` : ""}
    ${involvedFormats.size > 1 ? `<label class="select-field"><span class="sr-only">Format</span>
      <select name="format"><option value="">All formats</option>${formatOptions}</select></label>` : ""}
    <label class="select-field"><span class="sr-only">Price</span>
      <select name="price"><option value="">All prices</option><option value="free">Free</option></select></label>
  </form>`;
}

function emptyState(city, base, kind) {
  const online = kind === "online";
  const weekly = kind === "week";
  const focused = city || online || weekly;
  const place = city ? ` in the ${escapeHtml(city.name)} area` : "";
  return `<div class="empty-state">
    <span class="empty-icon" aria-hidden="true"><i></i></span>
    <div><h3>No verified upcoming ${online ? "online " : ""}events${place}${weekly ? " this week" : " yet"}</h3>
    <a class="text-link" href="${escapeHtml(focused ? `${base}#events` : "#cities")}">${focused ? "See all events" : "Browse cities"} <span aria-hidden="true">↗</span></a></div>
  </div>`;
}

function eventBoard({ kind, events, cities, base, city, updatedAt, now }) {
  return `<section class="event-board" id="events" aria-labelledby="events-heading">
  <div class="section-heading">
    <h2 id="events-heading"><span class="section-icon" aria-hidden="true"></span>Upcoming events</h2>
    <div class="section-meta">
      ${kind === "home" ? `<a class="text-link" href="${escapeHtml(base)}this-week/">This week <span aria-hidden="true">↗</span></a>` : ""}
      ${updatedAt ? `<p>Updated ${dateMarkup(updatedAt, "UTC", refreshOptions)}</p>` : ""}
    </div>
  </div>
  ${events.length ? `${filters(events, cities, city)}
    <p class="filter-count" data-filter-count aria-live="polite" hidden></p>
    <ul class="event-list">${events.map((event) => eventCard(event, cities, base, now)).join("")}</ul>
    <div class="empty-state" data-no-matches hidden>
      <div><h3>No events match these filters</h3><button type="button" class="text-link" data-clear-filters>Clear filters</button></div>
    </div>` : emptyState(city, base, kind)}
</section>`;
}

function boardLayout(props) {
  return `<div class="wrap board-layout">
  ${eventBoard(props)}
  ${cityDirectory(props.cities, props.city, props.base)}
</div>`;
}

function cityPage(props) {
  const { city, base } = props;
  const place = city ? `${city.name}, ${city.state}` : "Online";
  const cityHeading = city?.state === "DC" ? place : city?.name;
  return `<section class="city-hero${city ? " city-hero--illustrated" : ""}" aria-labelledby="city-heading">
    ${city ? `<figure class="city-visual"><img src="${escapeHtml(cityImageUrl(base, city.slug))}" alt="Pixel-art illustration of ${escapeHtml(city.name)}" width="320" height="188" fetchpriority="high"></figure>` : ""}
    <div class="wrap city-hero-inner">
      <nav aria-label="Breadcrumb" class="breadcrumb">
        <a href="${escapeHtml(base)}">All events</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(place)}</span>
      </nav>
      <div class="city-intro">
        <h1 id="city-heading">${city ? `AI events in <em>${escapeHtml(cityHeading)}</em>` : "<em>Online</em> AI events"}</h1>
        <p>Upcoming meetups, workshops, hackathons, and conferences ${city ? `in and around ${escapeHtml(place)}` : "you can attend remotely"}.</p>
      </div>
    </div>
  </section>
  ${boardLayout(props)}`;
}

function weekPage(props) {
  const { base, week } = props;
  const range = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" })
    .formatRange(new Date(week.start), new Date(week.end));
  return `<section class="city-hero" aria-labelledby="week-heading">
    <div class="wrap city-hero-inner">
      <nav aria-label="Breadcrumb" class="breadcrumb">
        <a href="${escapeHtml(base)}">All events</a><span aria-hidden="true">/</span><span aria-current="page">This Week</span>
      </nav>
      <div class="city-intro">
        <h1 id="week-heading">AI events <em>this week</em></h1>
        <p>${escapeHtml(range)}</p>
      </div>
    </div>
  </section>
  ${boardLayout(props)}`;
}

function eventWhen(event, zone) {
  const start = event.startDate ? dateMarkup(event.startDate, "UTC", dateOptions)
    : `${dateMarkup(event.start, zone, dateOptions)} <span class="detail-time">${dateMarkup(event.start, zone, timeOptions)}</span>`;
  const prior = event.previousDate ? dateMarkup(event.previousDate, "UTC", dateOptions)
    : event.previousStart ? dateMarkup(event.previousStart, zone, { ...dateOptions, ...timeOptions }) : "";
  const end = event.endDate && event.endDate !== event.startDate ? dateMarkup(event.endDate, "UTC", dateOptions)
    : event.end && !event.startDate && !event.endDate ? dateMarkup(event.end, zone, { ...dateOptions, ...timeOptions }) : "";
  return `${start}
    ${end ? `<span class="minor-detail">Ends ${end}</span>` : ""}
    ${event.status === "postponed" ? '<span class="minor-detail">New date pending</span>' : ""}
    ${prior ? `<span class="minor-detail">Previously scheduled for ${prior}</span>` : ""}`;
}

function eventWhere(event, city) {
  if (event.format === "online") return "Online";
  const address = event.address ?? {};
  const cityLine = [address.addressLocality ?? city?.name, address.addressRegion ?? city?.state].filter(Boolean).join(", ");
  const countryCode = address.addressCountry ?? (city ? "US" : null);
  const country = ["US", "USA"].includes(countryCode) ? "United States" : countryCode;
  const lines = new Set([event.venue, address.streetAddress, [cityLine, address.postalCode].filter(Boolean).join(" "), country].filter(Boolean));
  return [...lines].map(escapeHtml).join("<br>") || "See organizer";
}

function eventDetail({ event, cities, base, now, calendar }) {
  const city = cities.find(({ slug }) => slug === event.city);
  const zone = city?.timeZone ?? "UTC";
  const source = externalUrl(event.url);
  const registrationOpen = Date.parse(event.startDate ? event.end : event.start) > now.getTime() && ["scheduled", "rescheduled"].includes(event.status);
  const cityLink = city ? `<a href="${escapeHtml(base)}cities/${escapeHtml(city.slug)}/">${escapeHtml(city.name)}, ${escapeHtml(city.state)}</a><span aria-hidden="true">/</span>` : "";
  const sourceName = source ? new URL(source).hostname.replace(/^www\./, "") : "";
  const description = event.description ? `<section class="event-description" aria-labelledby="about-heading"><h2 id="about-heading">About this event</h2>
    ${event.description.split(/\n\s*\n/).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}</section>` : "";
  return `<article class="wrap event-detail">
    <nav aria-label="Breadcrumb" class="breadcrumb">
      <a href="${escapeHtml(base)}">All events</a><span aria-hidden="true">/</span>${cityLink}<span aria-current="page">Event details</span>
    </nav>
    <div class="detail-hero">
      <div class="detail-labels"><span>${escapeHtml(event.category)} <span aria-hidden="true">·</span> ${escapeHtml(formats[event.format])}</span>${statusBadge(event, now)}</div>
      <h1>${escapeHtml(event.title)}</h1>
      ${event.organizer ? `<p>Organized by ${escapeHtml(event.organizer)}</p>` : ""}
    </div>
    <div class="detail-grid">
      <div>
        <dl class="event-facts">
          <div><dt>${event.status === "postponed" ? "Original date" : "When"}</dt><dd>${eventWhen(event, zone)}</dd></div>
          <div><dt>Where</dt><dd>${eventWhere(event, city)}${event.format === "hybrid" ? '<span class="minor-detail">Online attendance available</span>' : ""}</dd></div>
          <div><dt>Price</dt><dd>${escapeHtml(event.price ?? "See organizer")}</dd></div>
          <div><dt>Last source check</dt><dd>${dateMarkup(event.checkedAt, "UTC", refreshOptions)}</dd></div>
        </dl>
        ${description}
      </div>
      ${source ? `<aside class="registration" aria-labelledby="registration-heading">
        <h2 id="registration-heading">Organizer's listing</h2>
        <p>${escapeHtml(sourceName)}</p>
        <a class="button" href="${escapeHtml(source)}" rel="noreferrer">${registrationOpen ? "Check registration" : "View official listing"} <span aria-hidden="true">↗</span></a>
        ${calendar ? calendarLink(event, base) : ""}
      </aside>` : ""}
    </div>
  </article>`;
}

export function renderPage({ kind, base, title, description, canonical, robots, jsonLd, events = [], cities = [], city = null, event = null, updatedAt = null, now = new Date(), week = null, calendar = false }) {
  const sortedCities = cities.toSorted((first, second) => first.name.localeCompare(second.name));
  const props = { kind, base, events, cities: sortedCities, city, event, updatedAt, now, week, calendar };
  const shareCity = city ?? (kind === "home" ? cities.find(item => item.slug === "miami") : null);
  const shareImage = shareCity && canonical ? new URL(cityImageUrl(base, shareCity.slug), canonical).href : null;
  let content;
  switch (kind) {
    case "home":
      content = `${hero(props)}${boardLayout(props)}`;
      break;
    case "city":
    case "online":
      content = cityPage(props);
      break;
    case "week":
      content = weekPage(props);
      break;
    case "event":
      content = eventDetail(props);
      break;
    default:
      content = `<section class="wrap missing-page"><h1>Page not found</h1><a class="button" href="${escapeHtml(base)}">Back to events <span aria-hidden="true">↗</span></a></section>`;
  }
  return `<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#100d20">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}"><meta property="og:url" content="${escapeHtml(canonical)}">` : ""}
  ${robots ? `<meta name="robots" content="${escapeHtml(robots)}">` : ""}
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:site_name" content="AI Event Scout">
  <meta property="og:type" content="website">
  ${shareImage ? `<meta property="og:image" content="${escapeHtml(shareImage)}">` : ""}
  <link rel="icon" type="image/x-icon" href="${escapeHtml(base)}favicon.ico" sizes="16x16 32x32">
  <link rel="icon" type="image/png" sizes="32x32" href="${escapeHtml(base)}favicon-32.png">
  <link rel="apple-touch-icon" sizes="180x180" href="${escapeHtml(base)}apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  ${(kind === "home" || kind === "city") ? `<link rel="preload" href="${escapeHtml(base)}fonts/scout-pixel.woff" as="font" type="font/woff" crossorigin>` : ""}
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&amp;family=IBM+Plex+Mono:wght@400;500;600&amp;family=Instrument+Sans:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${escapeHtml(base)}styles.css">
  ${jsonLd ? `<script type="application/ld+json">${escapeJson(jsonLd)}</script>` : ""}
  <script type="module" src="${escapeHtml(base)}client.js"></script>
</head>
<body data-page="${escapeHtml(kind)}">
  ${header(base, kind)}
  <main id="main">${content}</main>
  ${footer(base)}
</body>
</html>
`;
}
