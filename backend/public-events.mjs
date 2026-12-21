const eventFields = new Set([
  "id", "title", "start", "end", "city", "format", "venue", "organizer", "url", "description",
  "category", "status", "price", "checkedAt", "startDate", "endDate", "previousStart", "previousDate",
]);
const addressFields = new Set(["streetAddress", "addressLocality", "addressRegion", "postalCode", "addressCountry"]);

export function isDirectMeetingUrl(value) {
  if (typeof value !== "string") return false;
  const url = URL.parse(value);
  if (!url || !["https:", "http:"].includes(url.protocol)) return false;
  const host = url.hostname.replace(/\.$/, "");
  const path = url.pathname.toLowerCase();
  if (/(^|\.)(?:zoom\.(?:us|com)|zoomgov\.com)$/.test(host)) {
    return /^\/(?:j|my|w|wc|join)(?:\/|$)/.test(path);
  }
  if (host === "meet.google.com") return /^\/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}(?:\/|$)|lookup\/[^/])/.test(path);
  if (["teams.microsoft.com", "teams.live.com", "teams.cloud.microsoft"].includes(host)) {
    return /^\/(?:l\/meetup-join|meet)(?:\/|$)/.test(path);
  }
  if (/(^|\.)webex\.com$/.test(host)) return /\/(?:meet|join|joinservice|j\.php)(?:\/|$)/.test(path);
  if (host === "meet.goto.com" || host === "global.gotomeeting.com") return /^\/(?:join\/)?\d+(?:\/|$)/.test(path);
  return host === "meet.jit.si" && path.length > 1;
}

export function stripDirectMeetingLinks(value) {
  if (typeof value !== "string") return value;
  return value.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)/gi,
    (match, label, markdownUrl, plainUrl) => isDirectMeetingUrl(markdownUrl ?? plainUrl) ? label ?? "" : match).trim();
}

export function publicEvents(events) {
  return events.filter(event => event && !isDirectMeetingUrl(event.url)).map(event => {
    const safe = Object.fromEntries(Object.entries(event).filter(([key, value]) =>
      (eventFields.has(key) && (typeof value === "string" || value === null)) ||
      (key === "address" && value && typeof value === "object")));
    if (safe.description) safe.description = stripDirectMeetingLinks(safe.description) || null;
    if (safe.address) {
      safe.address = Object.fromEntries(Object.entries(safe.address).filter(([key, value]) =>
        addressFields.has(key) && typeof value === "string" && !isDirectMeetingUrl(value)));
    }
    return safe;
  });
}
