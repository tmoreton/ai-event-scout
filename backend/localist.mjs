import { eventUrl } from "./http.mjs";
import { isAiTopic } from "./events.mjs";

const publicAudience = /^(?:public|general public|public (?:&|and) community|open to the public)$/i;
const publicInvitation = /\b(?:open to (?:the )?(?:general )?public|(?:general )?public (?:is |are )?(?:welcome|invited)|members of the public (?:may attend|are welcome|are invited))\b/i;
const restrictedAudience = /\b(?:by invitation|invitation required|invit(?:e|ation)[ -]only|closed to (?:the )?(?:general )?public|not open to (?:the )?(?:general )?public|private event|(?:faculty|staff|students?|members?|employees?|campus|affiliates?)[ -]only|(?:(?:only|exclusively) (?:to |for )?|(?:restricted|limited) to )(?:[\w&.-]+ ){0,4}(?:faculty|staff|students?|members?|employees?|affiliates?))\b/i;

function labels(values) {
  if (!Array.isArray(values)) return [];
  return values.map(value => typeof value === "string" ? value : value?.name)
    .filter(value => typeof value === "string")
    .map(value => value.replaceAll("&amp;", "&").trim());
}

function isPublic(event) {
  if (event.private === true || event.rejected === true || event.show_in_listings === false ||
      (event.publish_status && event.publish_status !== "published") ||
      (event.status && event.status !== "live")) return false;

  const audience = labels(event.filters?.event_target_audience);
  const text = `${event.title ?? ""} ${event.description_text ?? ""}`.replace(/\s+/g, " ");
  if (restrictedAudience.test(`${text} ${audience.join(" ")}`)) return false;
  return audience.some(label => publicAudience.test(label)) || publicInvitation.test(text);
}

function isUpcoming(event, now) {
  return Array.isArray(event.event_instances) && event.event_instances.some(row => {
    const instance = row?.event_instance;
    return instance && Number.isFinite(Date.parse(instance.start)) && Date.parse(instance.end || instance.start) >= now;
  });
}

export function localistCandidates({ body, url, now, limit }) {
  const pageUrl = eventUrl(url);
  if (!pageUrl || !Number.isInteger(limit) || limit < 1) return [];
  let result;
  try {
    result = JSON.parse(body);
  } catch {
    throw new Error("Malformed Localist event feed");
  }
  if (!Array.isArray(result?.events)) throw new Error("Malformed Localist event feed");

  const origin = new URL(pageUrl).origin;
  const candidates = new Set();
  for (const row of result.events) {
    const event = row?.event;
    if (!event || !isPublic(event) || !isUpcoming(event, now)) continue;
    const topics = [...labels(event.keywords), ...labels(event.tags), ...labels(event.filters?.event_topic)];
    if (!isAiTopic(`${event.title ?? ""} ${topics.join(" ")}`)) continue;

    const candidate = eventUrl(event.localist_url, pageUrl);
    if (!candidate) continue;
    const detail = new URL(candidate);
    if (detail.origin !== origin || !detail.pathname.startsWith("/event/") || detail.pathname.length <= 7) continue;
    candidates.add(detail.href);
    if (candidates.size === limit) break;
  }
  return [...candidates];
}
