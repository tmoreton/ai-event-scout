import { closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { eventUrl } from "./http.mjs";
import { isDirectMeetingUrl } from "./public-events.mjs";

const day = 86_400_000;
const maxBodyBytes = 4096;
const maxPending = 100;
const maxRetained = 1000;
const allowedFields = new Set(["title", "url", "city", "startDate", "website"]);
const privateHosts = /(?:^|\.)(?:localhost|localdomain|local|internal|lan|intranet|home|corp|test|example|invalid|onion|alt|arpa)$/i;
const privateParameter = /^(?:accesskey|accesstoken|apitoken|apikey|auth|authorization|authtoken|email|emailaddress|invite|invitecode|invitetoken|passcode|password|phone|pwd|sessionid|sessiontoken|signature|token)$/i;
const registrationError = "Use a public HTTPS event or registration page.";
const accepted = { message: "Thanks. Your event was submitted for review." };

class SubmissionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function submissionOrigins(setting = "") {
  const origins = new Set();
  for (const value of setting.split(",").map(value => value.trim()).filter(Boolean)) {
    const url = URL.parse(value);
    const loopback = url && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname);
    if (url?.origin !== value || (url.protocol !== "https:" && (url.protocol !== "http:" || !loopback))) {
      throw new Error("SCOUT_SUBMISSION_ORIGINS must contain exact HTTPS origins or local HTTP origins, with no paths.");
    }
    origins.add(value);
  }
  return origins;
}

function registrationUrl(value) {
  const normal = eventUrl(value);
  if (!normal || /[\x00-\x20\x7f]/.test(value.trim())) throw new SubmissionError(400, registrationError);
  const url = new URL(normal);
  url.hostname = url.hostname.replace(/\.$/, "");
  if (privateHosts.test(url.hostname) || isDirectMeetingUrl(url.href) ||
      [...url.searchParams.keys()].some(key => privateParameter.test(key.replace(/[^a-z\d]/gi, "")))) {
    throw new SubmissionError(400, registrationError);
  }
  const decoded = new URL(url);
  try {
    decoded.pathname = decodeURIComponent(url.pathname);
  } catch {
    throw new SubmissionError(400, registrationError);
  }
  if (isDirectMeetingUrl(decoded.href)) throw new SubmissionError(400, registrationError);
  return url.href;
}

function civilDate(timestamp, timeZone) {
  const { year, month, day } = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(timestamp).map(part => [part.type, part.value]),
  );
  return `${year}-${month}-${day}`;
}

function normalizeSubmission(value, zones) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !allowedFields.has(key))) {
    throw new SubmissionError(400, "Send only the event title, URL, city and start date.");
  }
  if (value.website != null && typeof value.website !== "string") throw new SubmissionError(400, "Invalid form data.");
  if (value.website?.trim()) return null;
  const { title, url, city, startDate } = value;
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  if (cleanTitle.length < 3 || cleanTitle.length > 160 || /[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(cleanTitle)) {
    throw new SubmissionError(400, "Enter an event title between 3 and 160 characters.");
  }
  const zone = zones.get(city);
  if (!zone) throw new SubmissionError(400, "Choose a supported city or Online.");
  const today = civilDate(Date.now(), zone);
  const timestamp = typeof startDate === "string" && /^\d{4}-\d\d-\d\d$/.test(startDate) ? Date.parse(startDate) : NaN;
  if (!Number.isFinite(timestamp) || !new Date(timestamp).toISOString().startsWith(startDate) ||
      startDate < today || timestamp > Date.parse(today) + 365 * day) {
    throw new SubmissionError(400, "Choose a valid event date within the next year.");
  }
  return { title: cleanTitle, url: registrationUrl(url), city, startDate };
}

function readJson(request) {
  const type = request.headers["content-type"]?.split(";", 1)[0]?.trim().toLowerCase();
  if (type !== "application/json") throw new SubmissionError(415, "Send the form as JSON.");
  if (Number(request.headers["content-length"]) > maxBodyBytes) throw new SubmissionError(413, "The form is too large.");

  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    const finish = error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      request.off("data", onData);
      if (error) {
        request.pause();
        reject(error);
        return;
      }
      try {
        resolve(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, size))));
      } catch {
        reject(new SubmissionError(400, "Send a valid JSON form."));
      }
    };
    const onData = chunk => {
      size += chunk.length;
      if (size > maxBodyBytes) finish(new SubmissionError(413, "The form is too large."));
      else chunks.push(chunk);
    };
    const timer = setTimeout(() => finish(new SubmissionError(408, "The form took too long to arrive.")), 5000);
    request.once("end", () => finish());
    request.once("error", () => finish(new SubmissionError(400, "The request was interrupted.")));
    request.on("data", onData);
  });
}

// Retain approvals long enough to revoke a multi-day event. Include a one-day time zone buffer.
const oldestDate = (now, days) => new Date(now - days * day).toISOString().slice(0, 10);

function withDatabase(directory, operation) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const path = join(directory, "submissions.sqlite");
  closeSync(openSync(path, "a", 0o600));
  const database = new DatabaseSync(path);
  try {
    database.exec(`
      PRAGMA busy_timeout = 250;
      CREATE TABLE IF NOT EXISTS submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        city TEXT NOT NULL,
        start_date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
        UNIQUE (url, start_date)
      ) STRICT;
    `);
    return operation(database);
  } finally {
    database.close();
  }
}

function transaction(database, work) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function addSubmission(directory, { title, url, city, startDate }) {
  return withDatabase(directory, database => transaction(database, () => {
    if (database.prepare("SELECT 1 FROM submissions WHERE url = ? AND start_date = ?").get(url, startDate)) return true;
    const now = Date.now();
    database.prepare(`
      DELETE FROM submissions WHERE start_date < CASE WHEN status = 'approved' THEN ? ELSE ? END
    `).run(oldestDate(now, 31), oldestDate(now, 1));
    const { total, pending } = database.prepare(`
      SELECT COUNT(*) AS total, COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending FROM submissions
    `).get();
    if (pending >= maxPending || total >= maxRetained) return false;
    database.prepare("INSERT INTO submissions (title, url, city, start_date) VALUES (?, ?, ?, ?)").run(title, url, city, startDate);
    return true;
  }));
}

export function readApprovedSubmissions(directory) {
  if (!existsSync(join(directory, "submissions.sqlite"))) return [];
  return withDatabase(directory, database => database.prepare(`
    SELECT id, title, url, city, start_date AS startDate FROM submissions WHERE status = 'approved' ORDER BY id
  `).all());
}

export function moderateSubmissions(directory, args) {
  const [action, rawId] = args;
  if (action === "list" && args.length === 1) {
    return withDatabase(directory, database => database.prepare(`
      SELECT id, status, title, url, city, start_date AS startDate FROM submissions ORDER BY id
    `).all());
  }
  const id = Number(rawId);
  if (!["approve", "reject"].includes(action) || args.length !== 2 || !/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(id)) {
    throw new SubmissionError(400, "Usage: node backend/server.mjs --submissions list|approve|reject [id]");
  }
  const status = action === "approve" ? "approved" : "rejected";
  return withDatabase(directory, database => transaction(database, () => {
    const row = database.prepare("SELECT status FROM submissions WHERE id = ?").get(id);
    if (!row) throw new SubmissionError(404, `Submission ${id} was not found.`);
    if (row.status === status) return { id, status };
    if (row.status === "rejected") throw new SubmissionError(409, `Submission ${id} is already rejected.`);
    database.prepare("UPDATE submissions SET status = ? WHERE id = ?").run(status, id);
    return { id, status };
  }));
}

function intakeBudget() {
  const burst = 16;
  const refillMs = 2000;
  let tokens = burst;
  let refill = performance.now();
  return () => {
    const now = performance.now();
    tokens = Math.min(burst, tokens + (now - refill) / refillMs);
    refill = now;
    if (tokens < 1) return Math.ceil((1 - tokens) * refillMs / 1000);
    tokens--;
    return 0;
  };
}

export function makeSubmissionHandler({ directory, origins, cities, reply }) {
  const zones = new Map([...cities.map(city => [city.slug, city.timeZone]), ["online", "UTC"]]);
  const consume = intakeBudget();
  return async (request, response) => {
    const preflight = request.method === "OPTIONS";
    const fail = (status, error) => {
      if (!request.readableEnded) response.setHeader("Connection", "close");
      reply(response, status, { error });
    };
    response.setHeader("Vary", preflight ? "Origin, Access-Control-Request-Method, Access-Control-Request-Headers" : "Origin");
    if (!preflight && request.method !== "POST") {
      response.setHeader("Allow", "POST, OPTIONS");
      return fail(405, "Method not allowed");
    }
    if (!origins.size) return fail(503, "Event submissions are currently unavailable.");
    const origin = request.headers.origin;
    if (!origins.has(origin)) return fail(403, "This origin is not allowed to submit events.");
    response.setHeader("Access-Control-Allow-Origin", origin);
    if (preflight) {
      const requestedHeaders = (request.headers["access-control-request-headers"] ?? "").split(",").map(value => value.trim().toLowerCase());
      if (request.headers["access-control-request-method"] !== "POST" || requestedHeaders.some(value => value && value !== "content-type")) {
        return fail(403, "This request is not allowed to submit events.");
      }
      response.writeHead(204, {
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "600",
      }).end();
      return;
    }
    const retryAfter = consume();
    if (retryAfter) {
      response.setHeader("Retry-After", String(retryAfter));
      return fail(429, "Too many submissions. Try again shortly.");
    }
    try {
      const event = normalizeSubmission(await readJson(request), zones);
      if (event && !addSubmission(directory, event)) return fail(503, "The review queue is full. Try again later.");
      reply(response, 202, accepted);
    } catch (error) {
      if (response.destroyed) return;
      if (error instanceof SubmissionError) return fail(error.status, error.message);
      console.error("[scout] Could not save a submission");
      return fail(503, "Event submissions are temporarily unavailable.");
    }
  };
}
