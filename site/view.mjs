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
      <a href="${escapeHtml(base)}cities/"${kind === "cities" ? ' aria-current="page"' : kind === "city" ? ' aria-current="location"' : ""}>Cities</a>
      <a href="${escapeHtml(base)}submit/"${kind === "submit" ? ' aria-current="page"' : ""}>Submit</a>
    </nav>
  </div>
</header>`;
}

function footer(base) {
  return `<footer class="site-footer">
  <div class="wrap footer-inner">
    ${brand(base)}
    <p>Times are local for in-person events and UTC for online events.</p>
    <nav class="footer-links" aria-label="Footer navigation">
      <a class="text-link" href="${escapeHtml(base)}cities/">Browse cities <span aria-hidden="true">↗</span></a>
      <a class="text-link" href="${escapeHtml(base)}submit/">Submit event <span aria-hidden="true">↗</span></a>
    </nav>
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
      <a class="text-link" href="${escapeHtml(base)}cities/">Explore cities <span aria-hidden="true">↗</span></a>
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

function cityDirectory({ cities, city, base, events = [], kind }) {
  const standalone = kind === "cities";
  const counts = new Map();
  if (standalone) for (const event of events) counts.set(event.city, (counts.get(event.city) ?? 0) + 1);
  const tag = standalone ? "section" : "aside";
  const links = cities.map(({ slug, name, state }) => {
    const count = counts.get(slug) ?? 0;
    return `<li data-directory-city="${escapeHtml(`${name} ${state}`)}"><a class="city-link" href="${escapeHtml(base)}cities/${escapeHtml(slug)}/"${slug === city?.slug ? ' aria-current="page"' : ""}>
    <img class="city-thumb" src="${escapeHtml(cityImageUrl(base, slug))}" alt="" width="320" height="188" loading="lazy" decoding="async">
    <span>${escapeHtml(name)}</span><small>${escapeHtml(state)}${standalone ? ` <b aria-hidden="true">·</b> ${count} ${count === 1 ? "event" : "events"}` : ""}</small><i aria-hidden="true">↗</i>
  </a></li>`;
  }).join("");
  return `<${tag} id="cities" class="city-directory${standalone ? " city-directory--full" : ""}" aria-labelledby="cities-heading" tabindex="-1">
  ${standalone ? '<h1 id="cities-heading">Browse by <em>city</em></h1>' : '<h2 id="cities-heading"><span class="section-icon section-icon--cities" aria-hidden="true"></span>Browse by city</h2>'}
  <form class="city-search" data-city-filter role="search" aria-label="Find a city" hidden>
    <label class="search-field"><span class="sr-only">Find a city</span>
      <span class="search-icon" aria-hidden="true"></span>
      <input type="search" name="city-search" placeholder="Find a city" autocomplete="off">
    </label>
  </form>
  <ul class="city-list" role="list">${links}</ul>
  <p class="city-no-matches" data-city-no-matches role="status" hidden>No cities match your search.</p>
</${tag}>`;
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
      <div class="event-kicker">
        <p class="event-type">${event.category && event.category !== "Other" ? `${escapeHtml(event.category)} <span aria-hidden="true">·</span> ` : ""}${escapeHtml(formats[event.format])}</p>
        ${event.status !== "scheduled" || event.price ? `<div class="event-badges">
          ${event.status === "scheduled" ? "" : statusBadge(event, now)}
          ${event.price ? `<span class="event-price">${escapeHtml(event.price)}</span>` : ""}
        </div>` : ""}
      </div>
      <h3><a href="${escapeHtml(href)}">${escapeHtml(event.title)}</a></h3>
      <p class="event-meta">${timing ? `${timing} <span aria-hidden="true">·</span> ` : ""}${escapeHtml(place)}</p>
      ${event.organizer ? `<p class="event-organizer">${escapeHtml(event.organizer)}</p>` : ""}
      ${calendarLink(event, base, true)}
    </div>
    <span class="event-arrow" aria-hidden="true">↗</span>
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

  return `<form class="event-filters" data-event-filters role="search" aria-label="Filter events" hidden>
    <label class="search-field"><span class="select-label">Search events</span>
      <span class="search-control"><span class="search-icon" aria-hidden="true"></span>
      <input id="event-search" type="search" name="search" placeholder="Event or organizer" autocomplete="off"></span>
    </label>
    <div class="event-selectors">
      ${showCities ? `<label class="select-field"><span class="select-label">City</span>
        <span class="select-control"><select name="city"><option value="">All cities</option>${cityOptions}${eventCitySlugs.has(null) ? '<option value="online">Online</option>' : ""}</select></span>
      </label>` : ""}
      ${involvedFormats.size > 1 ? `<label class="select-field"><span class="select-label">Format</span>
        <span class="select-control"><select name="format"><option value="">All formats</option>${formatOptions}</select></span>
      </label>` : ""}
      <label class="select-field"><span class="select-label">Price</span>
        <span class="select-control"><select name="price"><option value="">All prices</option><option value="free">Free</option></select></span>
      </label>
    </div>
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
    <a class="text-link" href="${escapeHtml(focused ? `${base}#events` : `${base}cities/`)}">${focused ? "See all events" : "Browse cities"} <span aria-hidden="true">↗</span></a></div>
  </div>`;
}

function eventBoard({ kind, events, cities, base, city, updatedAt, now }) {
  return `<section class="event-board" id="events" aria-labelledby="events-heading" tabindex="-1">
  <a class="board-city-link" href="${escapeHtml(base)}cities/">
    <span class="section-icon section-icon--cities" aria-hidden="true"></span>
    <span>Browse by city</span><span class="board-city-arrow" aria-hidden="true">→</span>
  </a>
  <div class="section-heading">
    <h2 id="events-heading"><span class="section-icon" aria-hidden="true"></span>Upcoming events</h2>
    <div class="section-meta">
      ${kind === "home" ? `<a class="text-link" href="${escapeHtml(base)}this-week/">This week <span aria-hidden="true">↗</span></a>` : ""}
      ${updatedAt ? `<p>Updated ${dateMarkup(updatedAt, "UTC", refreshOptions)}</p>` : ""}
    </div>
  </div>
  ${events.length ? `${filters(events, cities, city)}
    <div class="filter-toolbar" data-filter-toolbar hidden>
      <p class="filter-count" data-filter-count role="status" aria-atomic="true"></p>
      <button type="button" class="text-link filter-reset" data-clear-filters data-toolbar-clear hidden>Clear filters</button>
    </div>
    <ul class="event-list" role="list" data-event-list>${events.map((event) => eventCard(event, cities, base, now)).join("")}</ul>
    <div class="empty-state" data-no-matches hidden>
      <span class="empty-icon" aria-hidden="true"><i></i></span>
      <div><h3>No events match your filters</h3><button type="button" class="text-link filter-reset" data-clear-filters>Clear filters</button></div>
    </div>` : emptyState(city, base, kind)}
</section>`;
}

function boardLayout(props) {
  return `<div class="wrap board-layout">
  ${eventBoard(props)}
  ${cityDirectory(props)}
</div>`;
}

function cityPage(props) {
  const { city, base, events } = props;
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
        ${city && events.length ? '<a class="text-link city-events-link" href="#events">Browse events <span aria-hidden="true">↓</span></a>' : ""}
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
    <div class="detail-grid${source ? " detail-grid--registration" : ""}">
        <dl class="event-facts">
          <div><dt>${event.status === "postponed" ? "Original date" : "When"}</dt><dd>${eventWhen(event, zone)}</dd></div>
          <div><dt>Where</dt><dd>${eventWhere(event, city)}${event.format === "hybrid" ? '<span class="minor-detail">Online attendance available</span>' : ""}</dd></div>
          <div><dt>Price</dt><dd>${escapeHtml(event.price ?? "See organizer")}</dd></div>
          <div><dt>Last source check</dt><dd>${dateMarkup(event.checkedAt, "UTC", refreshOptions)}</dd></div>
        </dl>
      ${source ? `<aside class="registration" aria-labelledby="registration-heading">
        <h2 id="registration-heading">Organizer's listing</h2>
        <p>${escapeHtml(sourceName)}</p>
        <a class="button" href="${escapeHtml(source)}" rel="noreferrer">${registrationOpen ? "Check registration" : "View official listing"} <span aria-hidden="true">↗</span></a>
        ${calendar ? calendarLink(event, base) : ""}
      </aside>` : ""}
      ${description}
    </div>
  </article>`;
}

function submissionPage({ base, cities, submissionUrl, submissionEmail }) {
  const [local, domain] = submissionEmail?.split("@") ?? [];
  const mailto = submissionEmail ? `mailto:${encodeURIComponent(local)}@${domain}` : null;
  const enabled = submissionUrl || mailto;
  const cityOptions = cities.map(({ slug, name, state }) =>
    `<option value="${escapeHtml(slug)}">${escapeHtml(name)}, ${escapeHtml(state)}</option>`).join("");
  return `<section class="wrap submit-page" aria-labelledby="submit-heading">
    <div class="submit-content">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="${escapeHtml(base)}#events">All events</a><span aria-hidden="true">/</span><span aria-current="page">Submit an event</span>
      </nav>
      <header class="submit-intro">
        <h1 id="submit-heading">Submit an event</h1>
        ${enabled ? `<p>${mailto ? "Open a draft with your event details, then send it from your email app for review." : "We review each submission and verify the details on the organizer’s page before it appears on the board."}</p>` : ""}
      </header>
      ${enabled ? `<form class="submit-form" method="post" data-event-submission="${escapeHtml(submissionUrl)}"${mailto ? ` data-submission-mailto="${escapeHtml(mailto)}"` : ""} aria-labelledby="submit-heading">
        <div class="submit-field">
          <label for="submission-title">Event title</label>
          <input id="submission-title" name="title" type="text" minlength="3" maxlength="160" required>
        </div>
        <div class="submit-field">
          <label for="submission-url">Official event or registration URL</label>
          <input id="submission-url" name="url" type="url" inputmode="url" placeholder="https://" maxlength="2048" required>
        </div>
        <div class="submit-fields-row">
          <div class="submit-field select-field">
            <label for="submission-city">City or online</label>
            <span class="select-control"><select id="submission-city" name="city" required>
              <option value="" disabled selected>Select a city or Online</option>
              <option value="online">Online</option>${cityOptions}
            </select></span>
          </div>
          <div class="submit-field">
            <label for="submission-start">Event start date</label>
            <input id="submission-start" name="startDate" type="date" aria-describedby="submission-date-help" required>
            <small id="submission-date-help">Use the venue’s local date, or UTC for online events.</small>
          </div>
        </div>
        ${submissionUrl ? `<div hidden>
          <label for="submission-website">Website</label>
          <input id="submission-website" name="website" type="text" tabindex="-1" autocomplete="off">
        </div>` : ""}
        <div class="submit-feedback" data-submission-feedback role="region" aria-labelledby="submission-feedback-heading" aria-describedby="submission-feedback-text" tabindex="-1" hidden>
          <h2 id="submission-feedback-heading"></h2>
          <p id="submission-feedback-text"></p>
        </div>
        <button class="button" type="submit" disabled>${mailto ? "Open email draft" : "Submit event"}</button>
        ${submissionUrl ? "<noscript><p>Enable JavaScript to submit an event.</p></noscript>" : ""}
      </form>
      ${mailto ? `<p class="submit-email">You can also email the event details to <a href="${escapeHtml(mailto)}">${escapeHtml(submissionEmail)}</a>.</p>` : ""}` : `<div class="empty-state">
        <span class="empty-icon" aria-hidden="true"><i></i></span>
        <div>
          <h2>Event submissions are currently unavailable</h2>
          <a class="text-link" href="${escapeHtml(base)}#events">Browse events <span aria-hidden="true">↗</span></a>
        </div>
      </div>`}
    </div>
  </section>`;
}

export function renderPage({ kind, base, title, description, canonical, robots, jsonLd, events = [], cities = [], city = null, event = null, updatedAt = null, now = new Date(), week = null, calendar = false, submissionUrl = null, submissionEmail = null }) {
  const sortedCities = cities.toSorted((first, second) => first.name.localeCompare(second.name));
  const props = { kind, base, events, cities: sortedCities, city, event, updatedAt, now, week, calendar, submissionUrl, submissionEmail };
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
    case "cities":
      content = `<div class="wrap directory-page">${cityDirectory(props)}</div>`;
      break;
    case "week":
      content = weekPage(props);
      break;
    case "event":
      content = eventDetail(props);
      break;
    case "submit":
      content = submissionPage(props);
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
  <main id="main" tabindex="-1">${content}</main>
  ${footer(base)}
</body>
</html>
`;
}
