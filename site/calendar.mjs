const dayMilliseconds = 86_400_000;

// Interpret a civil date as a UTC date only while performing calendar arithmetic.
export function addDays(date, days) {
  return new Date(Date.parse(date) + days * dayMilliseconds).toISOString().slice(0, 10);
}

export function dateInZone(value, timeZone) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(value));
}

export function currentWeek(now) {
  const today = dateInZone(now, "America/New_York");
  const day = new Date(today).getUTCDay();
  const start = addDays(today, -((day + 6) % 7));
  return { start, end: addDays(start, 6) };
}

export function occursInWeek(event, zone, week) {
  const start = event.startDate ?? dateInZone(event.start, zone);
  const endsAt = Date.parse(event.end);
  const end = event.endDate ?? (endsAt > Date.parse(event.start) ? dateInZone(endsAt - 1, zone) : start);
  return start <= week.end && end >= week.start;
}

function text(value) {
  return String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
}

function utcTimestamp(value) {
  return new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, "");
}

function fold(line) {
  const parts = [];
  let part = "";
  let bytes = 0;
  for (const character of line) {
    const width = Buffer.byteLength(character);
    if (bytes + width > 75) {
      parts.push(part);
      part = " ";
      bytes = 1;
    }
    part += character;
    bytes += width;
  }
  parts.push(part);
  return parts.join("\r\n");
}

function times(event, zone) {
  if (event.startDate) {
    const compact = (date) => date.replace(/-/g, "");
    const last = event.endDate ?? (event.end && Date.parse(event.end) > Date.parse(event.start)
      ? dateInZone(Date.parse(event.end) - 1, zone)
      : event.startDate);
    return [
      `DTSTART;VALUE=DATE:${compact(event.startDate)}`,
      `DTEND;VALUE=DATE:${compact(addDays(last, 1))}`,
    ];
  }
  const start = utcTimestamp(event.start);
  const end = event.end
    ? utcTimestamp(Date.parse(event.end) + (event.endDate ? 1 : 0))
    : null;
  return [`DTSTART:${start}`, ...(end && end > start ? [`DTEND:${end}`] : [])];
}

export function makeCalendar(event, city) {
  const address = event.address ?? {};
  const locality = [address.addressLocality ?? city?.name, address.addressRegion ?? city?.state].filter(Boolean).join(", ");
  const localityAndZip = [locality, address.postalCode].filter(Boolean).join(" ");
  const location = event.format === "online"
    ? "Online"
    : [...new Set([event.venue, address.streetAddress, localityAndZip].filter(Boolean))].join(", ");
  const organizerUrl = new URL(event.url).href;
  const description = [event.description, organizerUrl].filter(Boolean).join("\n\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AI Event Scout//Event Calendar//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${event.id}@ai-event-scout`,
    `DTSTAMP:${utcTimestamp(event.checkedAt)}`,
    ...times(event, city?.timeZone ?? "UTC"),
    `SUMMARY:${text(event.title)}`,
    ...(location ? [`LOCATION:${text(location)}`] : []),
    `DESCRIPTION:${text(description)}`,
    `URL:${organizerUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(fold).join("\r\n");
}
