# AI Event Scout

AI Event Scout finds upcoming AI meetups, workshops, hackathons, and conferences across 36 U.S. cities and online. Coverage includes the 20 most populous incorporated places in the July 1, 2025 Census estimates plus 16 additional tech and conference hubs, including Miami, Cincinnati, Kansas City, Sacramento, and St. Louis. [U.S. Census Bureau city population estimates](https://www.census.gov/data/tables/time-series/demo/popest/2020s-total-cities-and-towns.html)

The public site is generated HTML. A separate Node.js service checks organizer pages, optionally discovers candidates through Brave and X, and publishes a read-only snapshot. GitHub Actions builds and deploys the site from that snapshot. Each city and event has a local page with visible dates and source links.

## Preview locally

Use Node.js 22.13 or later. Run these commands from the project root.

```sh
npm run build
npm run preview
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Set `PREVIEW_PORT` to an available port if needed. The preview starts with the organizer data captured in `data/snapshot.json`. The build filters the upcoming board against the current time.

The **This Week** page shows the current Monday–Sunday window. Use **Free** to show events the source marked free. Each upcoming event has a calendar download.

To refresh from public organizer pages locally, run a one-time collection, then build from the resulting snapshot.

```sh
npm run ingest
EVENT_SNAPSHOT_FILE=backend/.state/snapshot.json npm run build
```

## Deploy the backend

Deploy `backend/Dockerfile` from the project root on an always-on container host. Run a single instance and attach a persistent volume at `/data` for the snapshot and collection state. The container includes the last bundled snapshot as a starting point for an empty volume. Give the read-only endpoint a public HTTPS URL so GitHub Actions can fetch it. The service includes `GET /healthz` for host health checks and `GET /api/snapshot` for builds. The public snapshot contains the same event fields used by the static site.

```sh
docker build -f backend/Dockerfile -t ai-event-scout-backend .
docker run --rm -p 127.0.0.1:8787:8787 -v ai-event-scout-data:/data ai-event-scout-backend
```

Keep discovery credentials in the backend host's environment. `BRAVE_SEARCH_API_KEY` enables web search across all configured cities. `X_BEARER_TOKEN` enables X recent search for a rotating set of cities. The organizer watchlist works without either key. [Brave Search API](https://api-dashboard.search.brave.com/documentation/services/web-search) · [X recent search](https://docs.x.com/x-api/posts/search/introduction)

`backend/x-organizers.json` lists X accounts verified on organizer sites. The first daily X query also checks those accounts for announcements with event links. The default is five queries across the 36 configured cities, with up to ten results per query.

The service checks calendars and events due for a recheck every three hours by default. Optional web and social discovery run once per day. Adjust these intervals with `SCOUT_INTERVAL_MINUTES` and `SCOUT_DISCOVERY_INTERVAL_MINUTES`. The Docker image stores its state under `/data`. For a direct Node deployment, set `SCOUT_DATA_DIR` to the persistent volume path and configure `HOST` and `PORT` for the host.

Wait for the first collection, then confirm that the hosted snapshot returns JSON with `generatedAt` and `events`.

## Event submissions

The **Submit event** page asks for the event name, city or online format, start date, and public registration link.

### Email submissions

Set `EVENT_SUBMISSION_EMAIL` to the public email address that should receive submissions. For GitHub Pages, add it as an Actions repository variable and run **Publish event board**. Leave `EVENT_SUBMISSION_URL` empty for email mode. The form opens a prefilled draft, and the visitor sends it from their email app. Review the registration link before adding an emailed event to the source registry in `backend/sources.json`.

### Private review queue

The backend stores submissions in a private SQLite queue on the persistent volume. A submitted event appears on the board after a moderator approves it and the crawler verifies the date and location against the registration page.

Set `SCOUT_SUBMISSION_ORIGINS` on the backend to the frontend's origin, such as `https://tmoreton.github.io`. Use comma-separated origins for more than one frontend. Set the GitHub Actions repository variable `EVENT_SUBMISSION_URL` to the complete public HTTPS endpoint, such as `https://your-backend.example/api/submissions`. Run **Publish event board** after setting the variable.

For a local preview, run the backend and frontend in separate terminals.

```sh
SCOUT_SUBMISSION_ORIGINS=http://127.0.0.1:4173 SCOUT_RUN_ON_START=0 npm run backend
```

```sh
EVENT_SUBMISSION_URL=http://127.0.0.1:8787/api/submissions npm run build
npm run preview
```

Review submissions through the backend's terminal using its usual `SCOUT_DATA_DIR`. Use the ID shown by `list` to approve or reject a pending submission. To revoke an approval, reject that ID and refresh the board.

```sh
npm run submissions -- list
npm run submissions -- approve 1
npm run submissions -- reject 2
```

The next collection checks approved submissions. To refresh immediately, run `npm run ingest`. The Pages workflow reads the refreshed snapshot through `EVENT_API_URL`. A local build can read the same snapshot through `EVENT_SNAPSHOT_FILE`.

## Publish to GitHub Pages

1. Push the project files to a GitHub repository with `main` as the default branch. Include the `.github` directory.
2. In **Settings → Pages**, set the source to **GitHub Actions**.
3. Run **Publish event board** from the Actions tab. The workflow also runs on pushes to `main`. The first publish can use the checked-in snapshot in `data/snapshot.json`.
4. For automatic updates, deploy the backend and create an Actions repository variable named `EVENT_API_URL` with its complete HTTPS snapshot URL, such as `https://your-backend.example/api/snapshot`. The workflow rebuilds hourly with that variable and daily from the bundled snapshot otherwise, so the week window and upcoming boards roll forward. A failed fetch stops the deployment before it replaces the previous site.

The workflow reads the actual Pages URL, including a repository path such as `/ai-event-scout/`, and uses it for asset links, canonical URLs, and `sitemap.xml`. Submit that sitemap in Search Console after deployment. For a Pages project under `username.github.io/repo/`, crawler policy is controlled by `username.github.io/robots.txt`. A root or custom-domain build generates its own `robots.txt`.

GitHub Pages support for private repositories depends on the account plan. Another static host can publish the generated `dist/` directory while this source repository stays private. Set `PUBLIC_SITE_URL` to the final public site URL and `EVENT_API_URL` to the backend snapshot URL in the host's build environment. Configure an hourly scheduled build there to publish new listings automatically. [GitHub Pages availability](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## Discovery and coverage

`backend/sources.json` lists organizer calendars and `data/cities.json` defines the city coverage. Collection reads Schema.org `Event` data on public HTML pages that permit the crawler. When web or social discovery is enabled, candidate links are checked against the destination for a valid event date and location before publishing. Pages with ambiguous dates or missing structured data can be skipped. Existing listings stay available through brief source outages, and the public board leaves out events with cancelled or postponed status.

Daily Brave discovery rotates through general AI event, Meetup, Luma, and organizer calendar searches. It prioritizes event details, skips URLs already watched or listed, and checks up to 80 candidate pages by default. Set `SCOUT_MAX_DISCOVERY_PAGES` to adjust the page budget. Identical online sessions posted by several chapters are grouped using their title, schedule, and description.

Cities with fewer than three verified events starting in the next 30 days are eligible for an extra search. Up to four eligible cities receive that pass in each daily round, with a rotating selection. Set `SCOUT_LOW_COVERAGE_QUERIES` to adjust the daily extra-query budget. The extra pass can favor a search pattern that has previously produced more new events in that city, while the regular pass continues rotating. The private snapshot records successful checks and unique new listings by source so operators can compare yield over time.

When a source asks the crawler to retry later, the crawler saves its deadline in `origin-cooldowns.json` in the persistent volume. The next crawl respects that deadline, including after a restart. Previously verified listings remain available while the origin is on cooldown.

Add `format` to a source for an iCalendar feed (`ical`), an RSS or Atom feed (`rss`), or a public Localist event endpoint (`localist`). Feed entries lead to individual event pages for verification. Localist discovery requires a public audience signal, and the registry can prefer an organizer’s own page when its details differ from an aggregator listing. Luma and Meetup registrations use the same detail checks as other public event pages.

The source registry also supports selected organizer indexes that link to their event pages and specific conference editions whose dates and location are verified against visible organizer text. Those dated entries expire after their editions. `excludedEvents` records exact event pages already reviewed as closed, private, or duplicate listings. The [source audit](SOURCE-AUDIT.md) records the live crawl and remaining gaps for every city.

For an HTML calendar that links to another registration site, set `eventLinkTargets` to an object mapping exact HTTPS origins to anchored detail-path expressions. For example, `https://www.eventbrite.com` can map to `^/e/(?:[a-z0-9-]+-)?tickets-[0-9]+/?$`. Scout checks each registration redirect against those rules and verifies the AI topic, date, location, and any visible registration restrictions on the linked event page. Same-origin and outbound links share the eight-link limit for each source check.

Cities without a dedicated calendar use web discovery. An explicit list of nearby municipalities in `data/cities.json` lets a city board cover its metro area. Event pages and structured addresses show the organizer's actual venue municipality. City pages with no confirmed upcoming listings are still browsable and gain sitemap coverage once they have an upcoming event. Online and hybrid listings also appear at `/online/`. The service keeps past event detail records for 30 days.

## Credits

Event listings link to the organizer or registration page. Organizer pages supply the dates, venues, and short description excerpts. Use the registration page to obtain access for online events.

AI Event Scout's pixel artwork and icon were made for the site. The display font adapts Bitcount and includes the SIL Open Font License and copyright notice. [Bitcount project](https://github.com/petrvanblokland/TYPETR-Bitcount) · [Font license](site/fonts/OFL-Bitcount.txt)
