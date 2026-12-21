import { createServer } from "node:http";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { runCrawl, socialQuery } from "./discover.mjs";
import { crawlFormats, eventUrl } from "./http.mjs";
import { publicEvents } from "./public-events.mjs";

function integer(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}`);
  }
  return value;
}

const workingDirectory = fileURLToPath(new URL(".", import.meta.url));
const statePath = join(process.env.SCOUT_DATA_DIR || join(workingDirectory, ".state"), "snapshot.json");
const seedPath = new URL("../data/snapshot.json", import.meta.url);
const empty = { generatedAt: null, events: [] };
const readJson = async path => JSON.parse(await readFile(path, "utf8"));

async function readState() {
  for (const path of [statePath, seedPath]) {
    try {
      const state = await readJson(path);
      if (!state || !Array.isArray(state.events)) throw new Error("Invalid snapshot");
      return state;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return empty;
}

async function saveState(path, state, mode = 0o644) {
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, `${JSON.stringify(state, null, 2)}\n`, { flag: "wx", mode });
    await rename(temp, path);
  } finally {
    await rm(temp, { force: true });
  }
}

async function readCooldowns(path) {
  try {
    return await readJson(path);
  } catch (error) {
    if (error.code !== "ENOENT") console.warn("[scout] Could not read origin cooldowns");
    return {};
  }
}

async function lockedRefresh(config) {
  const directory = dirname(statePath);
  await mkdir(directory, { recursive: true });
  // The transaction is only a writer lock. SQLite releases it if the process exits.
  const lock = new DatabaseSync(join(directory, "refresh.sqlite"));
  try {
    try {
      lock.exec("BEGIN IMMEDIATE");
    } catch (error) {
      if (error.errcode !== 5) throw error;
      console.info("[scout] A refresh already owns the state directory");
      return;
    }
    const cooldownPath = join(directory, "origin-cooldowns.json");
    const [state, cooldowns] = await Promise.all([readState(), readCooldowns(cooldownPath)]);
    let cooldownWrites = Promise.resolve();
    const onCooldown = deadlines => {
      // A restart can interrupt a crawl. Record the limit before attempting more work.
      cooldownWrites = cooldownWrites.then(() => saveState(cooldownPath, deadlines, 0o600))
        .catch(() => console.warn("[scout] Could not save origin cooldowns"));
      return cooldownWrites;
    };
    const run = await runCrawl(state, { ...config, crawlerOptions: { cooldowns, onCooldown } });
    if (run.checked) await saveState(statePath, run.state);
    console.info(run.checked
      ? `[scout] ${run.state.events.length} events · ${run.calendarCount} sources · ${run.recheckCount} rechecks · ${run.candidates} search candidates`
      : "[scout] No sources answered. Retaining the last successful snapshot.");
  } finally {
    lock.close();
  }
}

function reply(response, status, data, cache = "no-store") {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cache,
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(data));
}

const cities = await readJson(new URL("../data/cities.json", import.meta.url));
const sources = await readJson(new URL("./sources.json", import.meta.url));
const xOrganizers = await readJson(new URL("./x-organizers.json", import.meta.url));
for (const source of sources) {
  if (source.eventLinkPath) new RegExp(source.eventLinkPath);
  if (!eventUrl(source.url) || !source.name ||
      (source.format !== undefined && !Object.hasOwn(crawlFormats, source.format)) ||
      (source.excludedEvents !== undefined && (!Array.isArray(source.excludedEvents) || source.excludedEvents.some(url => !eventUrl(url)))) ||
      (source.replaces && (!Array.isArray(source.replaces) || source.replaces.some(url => !eventUrl(url)) ||
        !source.confirmedEvent || source.eventLinkPath || (source.format && source.format !== "html"))) ||
      (source.city !== null && !cities.some(city => city.slug === source.city)) ||
      (source.alsoCovers && (!Array.isArray(source.alsoCovers) || source.alsoCovers.some(slug => !cities.some(city => city.slug === slug)))) ||
      (source.confirmedEvent && (!Array.isArray(source.confirmedEvent.evidence) || source.confirmedEvent.evidence.length < 2 ||
        source.confirmedEvent.evidence.some(evidence => typeof evidence !== "string" || !evidence.trim()))) ||
      (source.expiresAt !== undefined && !Number.isFinite(Date.parse(source.expiresAt)))) {
    throw new Error(`Invalid source config: ${source.name ?? "unnamed"}`);
  }
}
const handles = new Set();
for (const { handle, name, url } of xOrganizers) {
  if (typeof handle !== "string" || !/^[a-z\d_]{1,15}$/i.test(handle) || handles.has(handle.toLowerCase()) || !name || !eventUrl(url)) {
    throw new Error(`Invalid or duplicate X organizer: ${name ?? "unnamed"}`);
  }
  handles.add(handle.toLowerCase());
}
if (cities.some(city => socialQuery(city, xOrganizers).length > 512)) {
  throw new Error("The X organizer watchlist exceeds the size of one search query");
}
const config = {
  cities,
  sources,
  xOrganizers,
  braveKey: process.env.BRAVE_SEARCH_API_KEY,
  xToken: process.env.X_BEARER_TOKEN,
  concurrency: integer("SCOUT_CONCURRENCY", 4, 1, 16),
  intervalMinutes: integer("SCOUT_INTERVAL_MINUTES", 180, 1, 10_080),
  discoveryIntervalMinutes: integer("SCOUT_DISCOVERY_INTERVAL_MINUTES", 1440, 1, 10_080),
  lowCoverageQueries: integer("SCOUT_LOW_COVERAGE_QUERIES", 4, 0, 32),
  maxDiscoveryPages: integer("SCOUT_MAX_DISCOVERY_PAGES", 80, 1, 120),
  maxRecheckPages: integer("SCOUT_MAX_RECHECK_PAGES", 24, 1, 120),
};

if (process.argv.includes("--once")) {
  await lockedRefresh(config);
} else {
  const server = createServer(async (request, response) => {
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      reply(response, 405, { error: "Method not allowed" });
      return;
    }
    const path = request.url.split("?")[0];
    if (path === "/healthz") {
      reply(response, 200, { ok: true });
      return;
    }
    if (path !== "/api/snapshot") {
      reply(response, 404, { error: "Not found" });
      return;
    }
    try {
      const { generatedAt, events } = await readState();
      reply(response, 200, {
        generatedAt,
        events: publicEvents(events),
      }, "public, max-age=60");
    } catch (error) {
      console.error(`[scout] Reading snapshot failed: ${error.message}`);
      reply(response, 500, { error: "Snapshot unavailable" });
    }
  });
  const port = integer("PORT", 8787, 1, 65_535);
  const host = process.env.HOST || "127.0.0.1";
  server.listen(port, host, () => console.info(`[scout] Listening at http://${host}:${port}`));

  let refresh;
  const tick = () => {
    if (!refresh) {
      refresh = lockedRefresh(config)
        .catch(error => console.error(`[scout] Refresh failed: ${error.message}`))
        .finally(() => { refresh = undefined; });
    }
  };
  const timer = setInterval(tick, config.intervalMinutes * 60_000);
  if (process.env.SCOUT_RUN_ON_START !== "0") tick();

  const stop = async () => {
    clearInterval(timer);
    server.close();
    await refresh;
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
