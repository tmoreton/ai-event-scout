# AI Event Scout source audit

## Calendar links to registration sites

The first pass followed approved Eventbrite, Luma, and Meetup links from four calendars. It added eight verified listings to the bundled snapshot, including six local events across Boston, New York, and Raleigh, plus two online education workshops. The pass used public pages without Brave or X API queries.

- [Keep Indiana Learning](https://keepindianalearning.org/upcoming-events/?_sft_big_topics=ai) added two online workshops.
- [Triangle Tech](https://triangletech.org/) added a Jan 11 event in Raleigh.
- [AI in NYC](https://aiinnyc.org/events) added two New York events, including the Jan 8 Startup Grind briefing.
- [Cerebral Valley Boston](https://cerebralvalley.ai/events/boston) added three events, including the Jan 12 Cambridge GDG study group.

## 36-city expansion

Dec 21, 2026

The expanded watchlist contains 240 sources, up from 187, with at least one new source covering each city. The public-source refresh and supplemental checks reached all 240 URLs. The board grew from 335 to 367 upcoming listings, including 314 in-person or hybrid events and 53 online-only events.

- Cincinnati launched with two listings. Kansas City, Sacramento, and St. Louis each launched with one. The expanded Raleigh and Denver catchment areas found events in Durham and Boulder, respectively. Listings show the original venue city.
- New sources include local AI and developer groups, campus feeds, and multi-city calendars. Fort Worth shares a new regional calendar with Dallas. Several recurring sources have yet to publish their next eligible events. [Global AI Dallas–Fort Worth calendar](https://www.meetup.com/amrobotics/events/ical/)
- The final refresh excluded a course listed as 40 separate sessions, two members-only meetings, and an invite-only dinner. Source checks ran without Brave or X API requests.

## Metro coverage update

The next live refresh checked all 187 watched sources and ran four supplemental city searches. After checking registration status and merging known copies, the board grew from 317 to 335 upcoming events. It now includes metro venues while showing their published municipality.

- Miami lists eMerge Americas Conference + Expo on March 3–4, 2027 at the Miami Beach Convention Center. Its February AI hackathon is a separate listing. [Official conference dates](https://emergeamericas.com/conference-expo/frequently-asked-questions/)
- The Dallas board picked up events in Farmers Branch, Frisco, and Irving. Boston added Cambridge listings, and San Jose added Santa Clara listings.

## December coverage audit

Dec 21, 2026

The board grew from **124 to 317 upcoming events** across all 32 cities and online. The backend watchlist grew from 115 to 182 sources. The audit ran 132 Brave searches across the 32 cities and online, using four query types, and checked 805 candidate pages. A follow-up crawl with the updated search and watchlist answered 157 of 182 source checks.

- Luma AI topic calendars and Meetup chapter pages yielded much of the new local coverage. New watches also include official organizer calendars, public university calendars and dated conference pages. The backend limits request frequency per origin and defers a host for the rest of a crawl if it returns HTTP 429.
- Search now rotates through general events, Meetup, Luma and organizer calendars. It prioritizes event pages and skips URLs already on the board or in the watchlist. Online chapter copies with the same title, times and agenda are merged.
- The audit removed registration mirrors, private or closed listings, and dates or cities that conflicted with the organizer’s page. Recurring listings need a usable date for each occurrence.
- Luma rate limits left 25 watchlist URLs unavailable in follow-up checks. Listings confirmed earlier during the audit are included. Pittsburgh has one listing, and Fort Worth, Jacksonville, Nashville and New Orleans each have two.

### Newly covered cities

- Charlotte gained three listings including the Jan 7 House Jam and the May 12 UNC Charlotte AI Summit. [CLT Startup House](https://cltstartuphouse.com/) · [UNC Charlotte](https://teaching.charlotte.edu/2027-ai-summit-for-smarter-learning/)
- New Orleans gained two listings including AI & Your Agency on Mar 22–23 and the optional Mar 24 workshop. [The Bureau](https://thebureau.community/ai-your-agency-new-orleans) · [Info-Tech LIVE](https://www.infotech.com/events/new-orleans-live)

### Coverage by city

The count reflects scheduled and rescheduled events on the published board. A shared calendar can appear in more than one city’s watchlist.

| City | Before | After | Next 90 days | Watched sources |
| --- | ---: | ---: | ---: | ---: |
| Atlanta, GA | 9 | 12 | 10 | 4 |
| Austin, TX | 5 | 16 | 15 | 7 |
| Boston, MA | 2 | 6 | 2 | 8 |
| Charlotte, NC | 0 | 3 | 2 | 5 |
| Chicago, IL | 5 | 9 | 8 | 5 |
| Columbus, OH | 5 | 6 | 3 | 4 |
| Dallas, TX | 2 | 4 | 4 | 5 |
| Denver, CO | 3 | 5 | 4 | 6 |
| Detroit, MI | 2 | 6 | 3 | 5 |
| Fort Worth, TX | 1 | 2 | 1 | 4 |
| Houston, TX | 6 | 9 | 8 | 6 |
| Indianapolis, IN | 2 | 3 | 3 | 4 |
| Jacksonville, FL | 1 | 2 | 2 | 4 |
| Las Vegas, NV | 6 | 16 | 15 | 7 |
| Los Angeles, CA | 3 | 8 | 6 | 4 |
| Miami, FL | 6 | 18 | 16 | 11 |
| Minneapolis, MN | 14 | 16 | 7 | 6 |
| Nashville, TN | 1 | 2 | 2 | 3 |
| New Orleans, LA | 0 | 2 | 1 | 3 |
| New York, NY | 5 | 19 | 17 | 4 |
| Philadelphia, PA | 2 | 4 | 4 | 5 |
| Phoenix, AZ | 3 | 13 | 13 | 6 |
| Pittsburgh, PA | 1 | 1 | 1 | 2 |
| Portland, OR | 2 | 3 | 2 | 5 |
| Raleigh, NC | 3 | 3 | 1 | 3 |
| Salt Lake City, UT | 1 | 4 | 4 | 5 |
| San Antonio, TX | 2 | 3 | 2 | 4 |
| San Diego, CA | 5 | 11 | 9 | 8 |
| San Francisco, CA | 12 | 29 | 21 | 8 |
| San Jose, CA | 4 | 7 | 5 | 4 |
| Seattle, WA | 7 | 18 | 16 | 10 |
| Washington, DC | 3 | 12 | 8 | 8 |
| Online | 1 | 45 | 43 | 10 |

## Earlier coverage audit

Last live crawl Dec 21, 2026. The audit covered all 32 configured cities and the online watchlist.

The watchlist grew from 36 to 115 entries. The final crawl read 115 of 115 sources and produced 120 upcoming listings across 30 cities plus online. Each source count below is before cross-source deduplication.

No upcoming event met the publication checks in Charlotte and New Orleans. The city pages and applicable monitors remain active.

### What changed

- Added four Meetup iCalendar groups, Portland’s Calagator iCalendar feed, Penn Engineering’s AI RSS feed, and public Localist endpoints at TCU and UNC Charlotte. The live crawl verified the Portland Enterprise AI Summit and the Fort Worth TCU AI program from the organizers’ own pages. The UNC Charlotte calendar returned no eligible AI event.
- Added recurring Luma calendars from Voxel51, LangChain, Intuit, AI Anonymous, Frontier Creatives, GeekWire, and Mission Robotics. Matching registration listings are deduplicated across providers when the organizer, schedule, and physical location evidence agree.
- Added 13 verified organizer accounts to the optional X search. The query test used a mocked X API. Live X use requires an X API token.
- AI Engineer Miami and React Miami are imported from their official organizer pages. The crawler now accepts calendar dates without times and resolves text postal addresses. The site displays the organizer’s dates without a midnight placeholder.
- The crawler follows event detail links on selected organizer calendars such as AI Engineer, Penn Engineering, and Atlanta Tech Village. It checks public conference pages for confirmed dates and location when their structured event data is absent or still describes a past year.
- Broad calendars use an AI topic filter. Individually verified adjacent conferences, such as React Miami, can be added as named organizer sources. City attribution uses the published venue locality.
- Dated, manually verified entries are tied to a specific edition. The crawler checks that the published evidence is still present and stops polling those editions after their expiry. New editions need fresh dates or structured organizer listings.
- This crawl used public sources. Brave and X search coverage is available when the backend has credentials.

### City-by-city results

#### Atlanta, GA

8 upcoming listings and 2 sources read.

Earliest upcoming listings

- Jan 13, 2027. [WednesdAI](https://atlantatechvillage.com/events/wednesdai-20270113)
- Jan 20, 2027. [WednesdAI](https://atlantatechvillage.com/events/wednesdai-20270120)
- Jan 27, 2027. [WednesdAI](https://atlantatechvillage.com/events/wednesdai-20270127)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Atlanta](https://atlanta.aitinkerers.org/)
- Linked event pages. 8 upcoming records. [Atlanta Tech Village WednesdAI](https://atlantatechvillage.com/events)

Additional sources reviewed

- Official visible heading gives Aug 17–20, 2027. No individual AI track times or exact venues verified yet. [Atlanta Tech Week](https://www.atl.tech/)
- Current upcoming item is a Jan 7 institute executive-director search vision talk, not a general AI development event. Richer repeat events present historically. Use same-origin detail links with a topical and public-access filter. [Georgia Tech Machine Learning Events](https://ml.gatech.edu/events)

#### Austin, TX

5 upcoming listings and 6 sources read.

Earliest upcoming listings

- Jan 7, 2027. [AI Tinkerers Austin – Ontologies and Knowledge Graphs for AI Agents](https://austin.aitinkerers.org/p/ai-tinkerers-austin-ontologies-and-knowledge-graphs-for-ai-agents)
- Jan 12, 2027. [Brain Food: Web Design and AI Search for Your Business](https://luma.com/fu6zab6d)
- Jan 27, 2027. [AI IMPACT SUMMIT 2027](https://www.eventbrite.com/e/ai-impact-summit-2027-tickets-2004940107834)

Monitored sources

- Calendar. 1 upcoming record. [AI Tinkerers Austin](https://austin.aitinkerers.org/)
- Calendar. 1 upcoming record. [Luma Austin](https://luma.com/austin)
- Organizer listing. 1 upcoming record. [AI Impact Summit 2027](https://www.eventbrite.com/e/ai-impact-summit-2027-tickets-2004940107834)
- Organizer listing. 1 upcoming record. [AI Engineering Summit Austin](https://www.eventbrite.com/e/ai-engineering-summit-austin-tickets-2005743102613)
- Verified organizer date. 1 upcoming record. [SXSW 2027](https://sxsw.com/)
- iCalendar feed. 0 upcoming records. [Austin Python Meetup](https://www.meetup.com/austinpython/events/ical/)

#### Boston, MA

2 upcoming listings and 4 sources read.

Earliest upcoming listings

- May 10, 2027. [ODSC AI East 2027 Conference – AI Engineering Accelerator](https://www.eventbrite.com/e/odsc-ai-east-2027-conference-ai-engineering-accelerator-tickets-2004577842288)
- May 18, 2027 to May 20, 2027. [Bio-IT World Conference & Expo 2027](https://www.bio-itworldexpo.com/)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Boston](https://boston.aitinkerers.org/)
- Verified organizer date. 1 upcoming record. [Bio-IT World Conference & Expo 2027](https://www.bio-itworldexpo.com/)
- Organizer listing. 1 upcoming record. [ODSC AI East](https://www.eventbrite.com/e/odsc-ai-east-2027-conference-ai-engineering-accelerator-tickets-2004577842288)
- iCalendar feed. 0 upcoming records. [Boston Python](https://www.meetup.com/bostonpython/events/ical/)

Additional sources reviewed

- Confirmed upcoming, exact city, and accepted by makeCrawler plus extractEvents. [ODSC AI for Work Summit](https://www.eventbrite.com/e/ai-for-work-summit-odsc-ai-east-2027-tickets-2006917288635)
- Confirmed planned during Boston AI Week 2027. The organizer says its date and venue will be announced soon. [Mission Control at Boston AI Week](https://missioncontrolconference.com/boston)

#### Charlotte, NC

0 upcoming listings and 2 sources read.

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Charlotte](https://charlotte.aitinkerers.org/)
- Public Localist calendar. 0 upcoming records. [UNC Charlotte Localist Public Events](https://campusevents.charlotte.edu/api/2/events?days=90&pp=60&type=30211495140558)

Additional sources reviewed

- Current AI Hub is legitimate. Its linked event “Career Meet Up: Using AI to Prep for an Interview” was Apr 16, 2026, at 11 AM, hence stale. Watch a topical public Localist RSS/API query or future known detail pages. [UNC Charlotte AI Institute](https://ai.charlotte.edu/)
- Eventbrite title confirms Jan 13, 2027, but current parser did not assign Charlotte. [AI in Action: Practical Skills for Everyday Use](https://www.eventbrite.com/e/ai-in-action-practical-skills-for-everyday-use-tickets-2003019593524)
- Eventbrite title confirms Feb 3, 2027, but current parser did not assign Charlotte. [Hybrid Day: Artificial Intelligence](https://www.eventbrite.com/e/hybrid-day-artificial-intelligence-tickets-2005307092495)

#### Chicago, IL

5 upcoming listings and 4 sources read.

Earliest upcoming listings

- Jan 7, 2027. [Chicago AI Forge: January Build Day](https://luma.com/gvwa9e58)
- Jan 12, 2027. [AI Tinkerers Chicago: January Meetup](https://chicago.aitinkerers.org/p/ai-tinkerers-chicago-january-meetup-2)
- Jan 13, 2027. [LangChain Chicago Meetup – Persistent Agents & Evals](https://luma.com/nehur3nx)

Monitored sources

- Calendar. 1 upcoming record. [AI Tinkerers Chicago](https://chicago.aitinkerers.org/)
- Calendar. 1 upcoming record. [Luma Chicago](https://luma.com/chicago)
- Organizer listing. 1 upcoming record. [Voxel51 Chicago AI, ML and Computer Vision Meetup](https://www.eventbrite.com/e/feb-18-chicago-ai-ml-and-computer-vision-meetup-tickets-2003941504986)
- Organizer listing. 1 upcoming record. [AI Engineering Summit Chicago](https://www.eventbrite.com/e/ai-engineering-summit-chicago-tickets-2006071849905)

Additional sources reviewed

- The official event site has no 2027 schedule at the audit date. [Chicago AI Week](https://chicagoaiweek.com/)

#### Columbus, OH

4 upcoming listings and 3 sources read.

Earliest upcoming listings

- Jan 4, 2027. [AI Tinkerers Columbus: Release v0.13.0 — January 4 at Improving](https://columbus.aitinkerers.org/p/ai-tinkerers-columbus-release-v0-13-0-january-4-at-improving)
- Feb 1, 2027. [AI Tinkerers Columbus: Release v0.14.0 — February 1 at Improving](https://columbus.aitinkerers.org/p/ai-tinkerers-columbus-release-v0-14-0-february-1-at-improving-3)
- Apr 30, 2027. [Stir Trek 2027](https://stirtrek.com/)

Monitored sources

- Calendar. 2 upcoming records. [AI Tinkerers Columbus](https://columbus.aitinkerers.org/)
- Verified organizer date. 1 upcoming record. [DataConnect Conference 2027](https://www.dataconnectconf.com/)
- Verified organizer date. 1 upcoming record. [Stir Trek 2027](https://stirtrek.com/)

#### Dallas, TX

2 upcoming listings and 4 sources read.

Earliest upcoming listings

- Jan 10, 2027. [Free AI Office Hours: 1:1 Help for Small Business – Dallas](https://www.eventbrite.com/e/free-ai-office-hours-11-help-for-small-business-dallas-tickets-2006237306791)
- Jan 14, 2027. [Ai Tech Meetup](https://www.eventbrite.com/e/ai-tech-meetup-tickets-2005485545252)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Dallas–Fort Worth](https://dallas-fort-worth.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [Layllen Sawyerr: AI Tech Meetup](https://www.eventbrite.com/e/ai-tech-meetup-tickets-2005485545252)
- Organizer listing. 1 upcoming record. [Lamplight AI Office Hours](https://www.eventbrite.com/e/free-ai-office-hours-11-help-for-small-business-dallas-tickets-2006237306791)
- Calendar. 0 upcoming records. [Luma Dallas](https://luma.com/dallas)

#### Denver, CO

3 upcoming listings and 3 sources read.

Earliest upcoming listings

- Jan 4, 2027. [AI Step by Step Workshop 1: Business Process Audit (EAST COLFAX)](https://www.eventbrite.com/e/ai-step-by-step-workshop-1-business-process-audit-east-colfax-tickets-2004013497317)
- Jan 11, 2027. [AI Step by Step Workshop 2: Outbound Sales Agents (EAST COLFAX)](https://www.eventbrite.com/e/ai-step-by-step-workshop-2-outbound-sales-agents-east-colfax-tickets-2004013499323)
- Jan 25, 2027. [AI Step by Step Workshop 3: Marketing at Scale (EAST COLFAX)](https://www.eventbrite.com/e/ai-step-by-step-workshop-3-marketing-at-scale-east-colfax-tickets-2004013502332)

Monitored sources

- Organizer listing. 1 upcoming record. [Mingle Denver AI Workshop 1](https://www.eventbrite.com/e/ai-step-by-step-workshop-1-business-process-audit-east-colfax-tickets-2004013497317)
- Organizer listing. 1 upcoming record. [Mingle Denver AI Workshop 2](https://www.eventbrite.com/e/ai-step-by-step-workshop-2-outbound-sales-agents-east-colfax-tickets-2004013499323)
- Organizer listing. 1 upcoming record. [Mingle Denver AI Workshop 3](https://www.eventbrite.com/e/ai-step-by-step-workshop-3-marketing-at-scale-east-colfax-tickets-2004013502332)

Additional sources reviewed

- First-party event calendar crawled but no Event JSON-LD. Individual official registrations below are preferable to a broad Eventbrite directory, which emits midnight placeholders and possible duplicate mixer listings. [Mingle Denver event calendar](https://mingledenver.com/calendar)
- AI For Good workshop November 19, 2026. Current chapter calendar specifically states no upcoming events. [GDG Denver](https://gdg.community.dev/gdg-denver/)
- Formerly Denver Startup Week and hosted downtown. No 2027 dates confirmed. [Colorado Startup Week](https://www.costartupweek.com/)

#### Detroit, MI

2 upcoming listings and 3 sources read.

Earliest upcoming listings

- Jan 29, 2027. [AI Workforce & Economic Development Summit 2027](https://www.eventbrite.com/e/ai-workforce-economic-development-summit-2027-tickets-2003684074003)
- Mar 22, 2027. [A.I. made E-Z: Learn about ChatGPT and how it works.](https://www.eventbrite.com/e/ai-made-e-z-learn-about-chatgpt-and-how-it-works-tickets-2003665509476)

Monitored sources

- Organizer listing. 1 upcoming record. [DSDT College AI Workforce & Economic Development Summit](https://www.eventbrite.com/e/ai-workforce-economic-development-summit-2027-tickets-2003684074003)
- Organizer listing. 1 upcoming record. [Detroit Public Library A.I. made E-Z](https://www.eventbrite.com/e/ai-made-e-z-learn-about-chatgpt-and-how-it-works-tickets-2003665509476)
- Calendar. 0 upcoming records. [Luma Detroit](https://luma.com/detroit)

Additional sources reviewed

- Exact Detroit TechTown venue Jan 30, youth workshop. Preserve eligibility if manually using this listing. [Black Boys Code Detroit: Artificial Intelligence Unleashed](https://www.eventbrite.ca/e/black-boys-code-detroit-artificial-intelligence-unleashed-tickets-2007171632384)

#### Fort Worth, TX

1 upcoming listing and 3 sources read.

Earliest upcoming listings

- Jan 26, 2027. [Leading Radically Distributed Innovation in the Age of AI](https://neeley.tcu.edu/degrees-programs/executive-education/ai-distributed-innovation.php)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Dallas–Fort Worth](https://dallas-fort-worth.aitinkerers.org/)
- Public Localist calendar. 1 upcoming record. [TCU Localist Public Events](https://calendar.tcu.edu/api/2/events?days=60&pp=100&type=137164)
- Verified organizer date. 1 upcoming record. [Leading Radically Distributed Innovation in the Age of AI](https://neeley.tcu.edu/degrees-programs/executive-education/ai-distributed-innovation.php)

Additional sources reviewed

- Official recurring teaching-and-technology calendar. January campus education sessions have exact Fort Worth addresses. Public attendee scope is unconfirmed. [TCU Koehler Center](https://calendar.tcu.edu/department/koehler_center)
- Parser confirms Jan 14 at Rees-Jones Hall, Fort Worth. The D2L grading and course management context targets faculty and staff. [TCU D2L Lumi AI Suite Overview](https://calendar.tcu.edu/event/lumi-ai-d2l)
- Parser confirms Jan 14 at the same Fort Worth campus pop-up. Public attendee scope unconfirmed. [TCU AI Allowed or Not](https://calendar.tcu.edu/event/ai-expectations-clear-S27)
- The regional title says Dallas, but the organizer registration address is in Fort Worth. General tech-focused format. Include only if adjacent technology networking is in scope. [Unplugged: Dallas Tech Edition](https://www.eventbrite.com/e/unplugged-dallas-tech-edition-tickets-2006055877130)

#### Houston, TX

5 upcoming listings and 4 sources read.

Earliest upcoming listings

- Jan 12, 2027. [AI Tinkerers Houston: January 12, 2027](https://houston.aitinkerers.org/p/ai-tinkerers-houston-january-12-2027)
- Feb 2, 2027. [Practical Applications of AI for Oil & Gas](https://www.eventbrite.com/e/practical-applications-of-ai-for-oil-gas-tickets-2004986257870)
- Feb 9, 2027. [Feb 9 - Houston Physical AI Workshop and Meetup](https://www.eventbrite.com/e/feb-9-houston-physical-ai-workshop-and-meetup-tickets-2005734879016)

Monitored sources

- Calendar. 1 upcoming record. [AI Tinkerers Houston](https://houston.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [Voxel51 Physical AI Workshop](https://www.eventbrite.com/e/feb-9-houston-physical-ai-workshop-and-meetup-tickets-2005734879016)
- Organizer listing. 1 upcoming record. [AIXP: The AI Experience](https://www.eventbrite.com/e/aixp-2027-ai-experience-houston-ai-conference-tickets-2005734592158)
- Organizer listing. 1 upcoming record. [Velocity Insight: Practical Applications of AI for Oil & Gas](https://www.eventbrite.com/e/practical-applications-of-ai-for-oil-gas-tickets-2004986257870)

Additional sources reviewed

- Official local ecosystem calendar with structured addresses and past AI events. Broad descriptions can also trigger AI keyword matches, so spot-check classification before enabling. [Ion District](https://iondistrict.com/events/)

#### Indianapolis, IN

2 upcoming listings and 3 sources read.

Earliest upcoming listings

- Feb 18, 2027. [AI at Work: Where Business Owners Start](https://www.eventbrite.com/e/ai-at-work-where-business-owners-start-tickets-2005144068887)
- Mar 2, 2027. [Real Work, Real Thinking: PBL After AI](https://www.eventbrite.com/e/real-work-real-thinking-pbl-after-ai-tickets-2003934744766)

Monitored sources

- Calendar. 0 upcoming records. [Indy AI](https://indyai.org/events/)
- Organizer listing. 1 upcoming record. [OWN Indiana: AI at Work](https://www.eventbrite.com/e/ai-at-work-where-business-owners-start-tickets-2005144068887)
- Organizer listing. 1 upcoming record. [Keep Indiana Learning: Real Work, Real Thinking](https://www.eventbrite.com/e/real-work-real-thinking-pbl-after-ai-tickets-2003934744766)

Additional sources reviewed

- Official Indiana ecosystem calendar, statewide scope. Resolved URL /tech-events/ has no Event JSON-LD. Filter topic and exact location before ingesting. [TechPoint Tech Events](https://techpoint.org/events/)

#### Jacksonville, FL

1 upcoming listing and 3 sources read.

Earliest upcoming listings

- Feb 10, 2027. [MSMAi Open House in Jacksonville](https://www.eventbrite.com/e/msmai-open-house-in-jacksonville-tickets-2006941092834)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Jacksonville](https://jacksonville.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [UF Jacksonville MSMAi Open House](https://www.eventbrite.com/e/msmai-open-house-in-jacksonville-tickets-2006941092834)
- iCalendar feed. 0 upcoming records. [Jacksonville AI Agent Academy](https://www.meetup.com/jacksonville-ai/events/ical/)

Additional sources reviewed

- Official group Dallas-style generic /jacksonville-ai really is Jacksonville AI Agent Academy. Past local community event history is visible. The dedicated upcoming page has zero confirmed future events. Check group links or future direct Meetup pages later. [Jacksonville AI Agent Academy](https://www.meetup.com/jacksonville-ai/events/)

#### Las Vegas, NV

6 upcoming listings and 5 sources read.

Earliest upcoming listings

- Jan 6, 2027 to Jan 9, 2027. [CES 2027](https://www.ces.tech/)
- Jan 6, 2027. [Snack & Drinks with an AI Chef · Press Launch & Mixer at CES 2027](https://luma.com/evnq1ew1)
- Jan 6, 2027. [CES 2027 ChatGPT X eclicktech – Winning Global Growth in the AI Era](https://luma.com/z3h0w89a)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Las Vegas](https://las-vegas.aitinkerers.org/)
- Calendar. 3 upcoming records. [Luma Las Vegas](https://luma.com/las-vegas)
- Verified organizer date. 1 upcoming record. [HumanX Las Vegas 2027](https://www.humanx.co/)
- Verified organizer date. 1 upcoming record. [Ai4 2027](https://ai4.com/)
- Verified organizer date. 1 upcoming record. [CES 2027](https://www.ces.tech/)

Additional sources reviewed

- Official 2026 replay page announces 2027 dates but does not attach a 2027 Las Vegas venue to those dates. Wait for official location before publishing. [AWS re:Invent 2027](https://aws.amazon.com/events/reinvent/)
- Official redirect is the 2027 Google Cloud Next Vegas registration flow, but page exceeds current 3 MB limit and visible HTML did not supply event dates. Seek a smaller first-party date announcement. [Google Cloud Next 2027](https://cloud.withgoogle.com/next/)

#### Los Angeles, CA

3 upcoming listings and 2 sources read.

Earliest upcoming listings

- Jan 6, 2027. [AI Policy January Meetup](https://luma.com/tqx8dxaz)
- Jan 15, 2027. [AI Tinkerers LA — Entertainment, Streaming & AI](https://la.aitinkerers.org/p/ai-tinkerers-la-entertainment-streaming-ai)
- Jan 27, 2027. [Los Angeles Physical AI Workshop and Meetup](https://luma.com/los-angeles-physical-ai-workshop-and-meetup-jan)

Monitored sources

- Calendar. 1 upcoming record. [AI Tinkerers Los Angeles](https://la.aitinkerers.org/)
- Calendar. 2 upcoming records. [AI LA Events](https://luma.com/aila-events)

Additional sources reviewed

- The Jan 6 Policy Meetup appears in the same host’s Luma feed. Jan 30 AI and the Human Advantage and Feb 10 policy forum are both in Santa Monica. [AI LA official calendar](https://www.joinai.la/events)
- Broad LA region includes Santa Monica, so use AI topic filtering and retain actual city attribution. No relevant city-proper output from the original crawl. [Luma Los Angeles](https://luma.com/la)

#### Miami, FL

6 upcoming listings and 9 sources read.

- April 26–27, 2027 at Hyatt Regency Miami. [AI Engineer Miami 2027](https://ai.engineer/miami/2027)
- April 29–30, 2027 at Hyatt Regency Miami. [React Miami 2027](https://www.reactmiami.com/)
- eMerge Americas advertises March 2–4, 2027. Its published venue is in Miami Beach, which has a separate municipality from Miami. [Official venue](https://emergeamericas.com/travel-to-miami/)

Earliest upcoming listings

- Jan 7, 2027. [NoMi Tech AI Workshop](https://luma.com/wcfyefpy)
- Jan 14, 2027. [AI Builders x Base44 Buildathon - Jan 14](https://www.eventbrite.nl/e/ai-builders-x-base44-buildathon-jan-14-tickets-2004954176915)
- Jan 14, 2027. [Mighty Humans Miami: Kickoff Gathering - Building Our Local AI Community](https://www.eventbrite.com/e/mighty-humans-miami-kickoff-gathering-building-our-local-ai-community-tickets-2006894009005)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Miami](https://miami.aitinkerers.org/)
- Calendar. 1 upcoming record. [Luma Miami](https://luma.com/miami)
- Organizer listing. 1 upcoming record. [NoMi Tech AI Workshop](https://luma.com/wcfyefpy)
- Linked event pages. 1 upcoming record. [AI Engineer Miami editions](https://ai.engineer/)
- Calendar. 1 upcoming record. [React Miami](https://www.reactmiami.com/)
- Calendar. 1 upcoming record. [Refresh Miami events](https://refreshmiami.com/events/)
- Organizer listing. 1 upcoming record. [Mighty Humans Miami](https://www.eventbrite.com/e/mighty-humans-miami-kickoff-gathering-building-our-local-ai-community-tickets-2006894009005)
- Organizer listing. 1 upcoming record. [AI Builders × Base44 Buildathon](https://www.eventbrite.nl/e/ai-builders-x-base44-buildathon-jan-14-tickets-2004954176915)
- Organizer listing. 1 upcoming record. [AI Builders Miami February](https://www.eventbrite.nl/e/ai-builders-miami-feb-18-tickets-2004954226062)

#### Minneapolis, MN

14 upcoming listings and 3 sources read.

Earliest upcoming listings

- Dec 21, 2026. [Wild AI December Meetup](https://luma.com/v4c2w2gu)
- Jan 13, 2027. [CEU – When Clients Bring AI: Leading the Design Conversation](https://www.eventbrite.com/e/ceu-when-clients-bring-ai-leading-the-design-conversation-tickets-2005104544669)
- Jan 18, 2027. [Wild AI January Meetup](https://luma.com/8kzm3krz)

Monitored sources

- Calendar. 13 upcoming records. [Wild AI](https://luma.com/wildai)
- Calendar. 1 upcoming record. [Luma Minneapolis](https://luma.com/minneapolis)
- Organizer listing. 1 upcoming record. [ASID Minnesota: When Clients Bring AI](https://www.eventbrite.com/e/ceu-when-clients-bring-ai-leading-the-design-conversation-tickets-2005104544669)

Additional sources reviewed

- Organizer metadata places May 20 at Minneapolis city level. Exact building unpublished. Consider city-level listing only after reconciling multi-day schedule visible on organizer page. [TECHSPO Twin Cities](https://www.eventbrite.com/e/techspo-twin-cities-2027-technology-expo-minneapolis-ai-saas-martech-tickets-2002188161689)

#### Nashville, TN

1 upcoming listing and 2 sources read.

Earliest upcoming listings

- Mar 5, 2027. [AI Governance & Ethics Executive Certificate](https://www.eventbrite.com/e/ai-governance-ethics-executive-certificate-tickets-2003423913857)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Nashville](https://nashville.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [Vanderbilt Law School AI Governance](https://www.eventbrite.com/e/ai-governance-ethics-executive-certificate-tickets-2003423913857)

Additional sources reviewed

- Official event hub uses an external embedded calendar. Linked member calendar responded HTTP 403 to crawler. Official top-level page exposes no current importable Event. No date invented. [Greater Nashville Technology Council](https://technologycouncil.com/events/)
- Active dates and official ticket links visible. Sample upcoming listings concern general business networking. Filter topical detail links before considering import. [Nashville Entrepreneur Center Events](https://ec.co/events/)

#### New Orleans, LA

0 upcoming listings and 1 source read.

Monitored sources

- Calendar. 0 upcoming records. [NOLAvate Black](https://nolavateblack.com/events/)

Additional sources reviewed

- First-party event week dates and summit ticket JSON-LD corroborate. Luma encodes venue name as the string address, so parser cannot confirm city using that field as delivered. 2027 AI sessions not yet verified from first-party agenda. Track for AI-specific listing without passing all entrepreneurship as AI. [New Orleans Entrepreneur Week](https://www.noew.org/)
- Active AI hub but no public structured upcoming event URLs from this page. Good institution source to monitor after dedicated recurring program is announced. [Artificial Intelligence at Tulane University](https://ai.tulane.edu/)

#### New York, NY

5 upcoming listings and 3 sources read.

Earliest upcoming listings

- Dec 27, 2026. [Informationbanker Fintech & AI networking walk](https://luma.com/attqk9dy)
- Jan 11, 2027. [B2B AI Mixer](https://luma.com/tmnqykb5)
- Jan 13, 2027. [Build Night ft. Plastic Labs – Build Your 2026 Coding-Agent Wrapped with Honcho](https://nyc.aitinkerers.org/p/build-night-ft-plastic-labs-build-your-2026-coding-agent-wrapped-with-honcho)

Monitored sources

- Calendar. 2 upcoming records. [AI Tinkerers New York City](https://nyc.aitinkerers.org/)
- Verified organizer date. 1 upcoming record. [The AI Summit New York 2027](https://newyork.theaisummit.com/)
- Calendar. 2 upcoming records. [Luma New York](https://luma.com/nyc)

#### Philadelphia, PA

2 upcoming listings and 3 sources read.

Earliest upcoming listings

- Jan 21, 2027. [Meet the Experts-Your First Conversation With AI](https://www.eventbrite.com/e/meet-the-experts-your-first-conversation-with-ai-tickets-2006062415687)
- Mar 2, 2027. [QUIEST Seminar: “TBD” (Jake Taylor, Axiomatic AI)](https://events.engineering.upenn.edu/event/quiest-seminar-tbd-jake-taylor-axiomatic-ai/)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Philadelphia](https://philadelphia.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [CIC Philadelphia AI event](https://www.eventbrite.com/e/meet-the-experts-your-first-conversation-with-ai-tickets-2006062415687)
- RSS feed. 1 upcoming record. [Penn Engineering AI Events RSS](https://events.engineering.upenn.edu/calendar/tag/ai/feed/)

Additional sources reviewed

- Calendar has one confirmed event, Axiomatic AI on Mar 2 at 2 PM EST. Same-origin detail parses. Machine-readable official alternative: https://events.engineering.upenn.edu/wp-json/tribe/events/v1/events/?tags=ai or https://events.engineering.upenn.edu/calendar/tag/ai/list/?ical=1. [Penn Engineering AI Events](https://events.engineering.upenn.edu/calendar/tag/ai/list/)
- Visible organizer hero heading is May 3–8, 2027. Stale meta description still says May 4–8, 2026. No 2027 AI-specific sessions verified yet. [Philly Tech Week](https://www.phillytechweek.com/)

#### Phoenix, AZ

3 upcoming listings and 3 sources read.

Earliest upcoming listings

- Jan 13, 2027. [Phoenix AI Tinkerers Demo Night — January 13, 2027 Updated Location](https://phoenix.aitinkerers.org/p/phoenix-ai-tinkerers-demo-night-january-13-2027)
- Jan 21, 2027. [AI/Tech Talks at Thunderbird – January 2027 – Monthly Series](https://www.eventbrite.com/e/aitech-talks-at-thunderbird-january-2027-monthly-series-tickets-1998630689193)
- Feb 2, 2027. [Feb 2 - Phoenix Physical AI Workshop](https://www.eventbrite.com/e/feb-2-phoenix-physical-ai-workshop-tickets-2004304379353)

Monitored sources

- Calendar. 1 upcoming record. [AI Tinkerers Phoenix](https://phoenix.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [Thunderbird AI/Tech Talks](https://www.eventbrite.com/e/aitech-talks-at-thunderbird-january-2027-monthly-series-tickets-1998630689193)
- Organizer listing. 1 upcoming record. [Phoenix Physical AI Workshop](https://www.eventbrite.com/e/feb-2-phoenix-physical-ai-workshop-tickets-2004304379353)

Additional sources reviewed

- Last listed Dec 18 event covered AI light shows with Gemini. No upcoming at time of crawl. Some event venues are outside city proper. [GDG Phoenix](https://gdg.community.dev/gdg-phoenix/)
- First-party statewide calendar. Phoenix Jan 20 mixer broadly tech, Feb 25 Smart City + Digital Transformation is at ASU SkySong in Scottsdale, not Phoenix proper. [Arizona Technology Council](https://www.aztechcouncil.org/events/)

#### Pittsburgh, PA

1 upcoming listing and 2 sources read.

Earliest upcoming listings

- Jan 13, 2027. [Steel City AI Innovators Monthly Meetup](https://www.eventbrite.com/e/steel-city-ai-innovators-monthly-meetup-tickets-1980999307255)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Pittsburgh](https://pittsburgh.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [Steel City AI Innovators January Meetup](https://www.eventbrite.com/e/steel-city-ai-innovators-monthly-meetup-tickets-1980999307255)

Additional sources reviewed

- Official first-party business/technology calendar with no Event JSON-LD. Narrow to AI or developer topics and exact Pittsburgh venues. [Pittsburgh Technology Council](https://www.pghtech.org/events)
- Official event homepage displays September 17–18, 2026, with future edition unannounced. [AI Horizons Pittsburgh](https://aihorizonspgh.com/)

#### Portland, OR

2 upcoming listings and 3 sources read.

Earliest upcoming listings

- Feb 8, 2027. [Learning to use AI in Positron](https://www.meetup.com/rladies-pdx/events/317868414/)
- May 5, 2027. [Enterprise AI Summit · Portland](https://events.itrevolution.com/2027-portland/)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Portland](https://portland.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [R-Ladies PDX: Learning to use AI in Positron](https://www.meetup.com/rladies-pdx/events/317868414/)
- iCalendar feed. 2 upcoming records. [Calagator Portland Tech Calendar](https://calagator.org/events.ics)

Additional sources reviewed

- https://calagator.org/events.ics provided a nonempty America/Los_Angeles VCALENDAR. Individual listings include Schema.org Microdata rather than JSON-LD. As a broad calendar apply AI topic filtering. An official R-Ladies detail is listed below. [Calagator Portland tech calendar](https://calagator.org/events)
- Active 2027 listings, statewide rather than Portland-only. Webflow HTML date markup but zero Event JSON-LD on list. Only use for leads or an AI-filtered, location-verified adapter. [Technology Association of Oregon](https://www.techoregon.org/events)
- Organizer page still advertises its Portland Oct 12–14, 2026 edition. [Pacific Northwest Software Quality Conference](https://pnsqc.org/)

#### Raleigh, NC

2 upcoming listings and 3 sources read.

Earliest upcoming listings

- Apr 18, 2027. [All Things AI 2027](https://events.allthingsai.org/events/all-things-ai-2027)
- Apr 27, 2027 to Apr 28, 2027. [DevOpsDays Raleigh 2027](https://devopsdays.org/events/2027-raleigh/welcome/)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Raleigh](https://raleigh.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [All Things AI 2027](https://events.allthingsai.org/events/all-things-ai-2027)
- Verified organizer date. 1 upcoming record. [DevOpsDays Raleigh 2027](https://devopsdays.org/events/2027-raleigh/welcome/)

Additional sources reviewed

- Official hub active. /events/ returned 403. Main page links to Localist campus events but no dedicated current date/location verified as AI. Search AI-tagged calendar or upcoming detail pages with exact Raleigh venue. [NC State AI Hub](https://ai.ncsu.edu/)

#### Salt Lake City, UT

1 upcoming listing and 2 sources read.

Earliest upcoming listings

- Mar 18, 2027. [SUMMIT 2027](https://luma.com/slopes-summit-2027)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers Salt Lake City](https://slc.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [Silicon Slopes SUMMIT 2027](https://luma.com/slopes-summit-2027)

Additional sources reviewed

- Feb 1–6 state-wide event. No single Salt Lake City address and no /schedule route as of this audit. Wait for event-level city and time. [Utah Tech Week](https://www.utahtechweek.com/)
- Latest AI event Dec 15, 2026. Upcoming section explicitly empty. [GDG Salt Lake City](https://gdg.community.dev/gdg-salt-lake-city/)
- Official WordPress calendar. Event detail adapter and topic filter would be needed. [University of Utah Kahlert School of Computing](https://www.cs.utah.edu/calendar/)

#### San Antonio, TX

2 upcoming listings and 3 sources read.

Earliest upcoming listings

- Jan 5, 2027. [But first, AI](https://www.eventbrite.com/e/but-first-ai-tickets-2007327441413)
- May 12, 2027. [TECHSPO San Antonio - Austin 2027 Technology Expo (AI ~ SaaS ~ MarTech)](https://www.eventbrite.com/e/techspo-san-antonio-austin-2027-technology-expo-ai-saas-martech-tickets-1996774607603)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers San Antonio](https://san-antonio.aitinkerers.org/)
- Organizer listing. 1 upcoming record. [Heather Rice: But First, AI](https://www.eventbrite.com/e/but-first-ai-tickets-2007327441413)
- Organizer listing. 1 upcoming record. [TECHSPO San Antonio–Austin](https://www.eventbrite.com/e/techspo-san-antonio-austin-2027-technology-expo-ai-saas-martech-tickets-1996774607603)

Additional sources reviewed

- Official organizer path redirects to luma.com/geekdom with no current Event JSON-LD. San Antonio startup community, broad topic. [Geekdom](https://geekdom.com/events/)

#### San Diego, CA

5 upcoming listings and 5 sources read.

Earliest upcoming listings

- Dec 22, 2026. [DevFest 2026](https://gdg.community.dev/events/details/google-gdg-san-diego-presents-devfest-2026/)
- Jan 14, 2027. [Open Source & AI - San Diego](https://luma.com/intuitosssdgjan2027)
- Jan 28, 2027. [Harnesses and Agentic Workflows (Part 2)](https://san-diego.aitinkerers.org/p/harnesses-and-agentic-workflows-part-2-2)

Monitored sources

- Calendar. 1 upcoming record. [AI Tinkerers San Diego](https://san-diego.aitinkerers.org/)
- Calendar. 1 upcoming record. [Luma San Diego](https://luma.com/sd)
- Linked event pages. 1 upcoming record. [Google Developer Group San Diego](https://gdg.community.dev/gdg-san-diego/)
- Calendar. 1 upcoming record. [Intuit Open Source Meetup](https://luma.com/intuit-open-source-meetup)
- iCalendar feed. 0 upcoming records. [San Diego Python Users Group](https://www.meetup.com/pythonsd/events/ical/)

Additional sources reviewed

- Official events calendar has only past events through September 2026 today. Campus mailing addresses use La Jolla, a district of San Diego, requiring alias support where relevant. [UC San Diego Halıcıoğlu Data Science Institute](https://datascience.ucsd.edu/events/)
- Established organizer. 2026 page links its Eventship schedule. No 2027 edition confirmed here. [San Diego Startup Week](https://startupsd.org/san-diego-startup-week/)

#### San Francisco, CA

12 upcoming listings and 6 sources read.

Earliest upcoming listings

- Dec 21, 2026. [Where is AI in 2026 and Where is it Going?](https://luma.com/1wia0g9l)
- Dec 21, 2026. [Degrees of Freedom: Embodied AI Builders Night @ Mission Robotics](https://luma.com/mission-915y)
- Jan 6, 2027. [Retro Gaming with Voice AI: Build your own interactive fiction game](https://luma.com/r2wpqpe0)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers San Francisco](https://sf.aitinkerers.org/)
- Linked event pages. 1 upcoming record. [AI Engineer World’s Fair editions](https://ai.engineer/)
- Verified organizer date. 1 upcoming record. [Databricks Data + AI Summit 2027](https://www.databricks.com/dataaisummit)
- Verified organizer date. 1 upcoming record. [2027 OCP Global Summit](https://www.opencompute.org/events/ocp-summit/2027-ocp-global-summit/)
- Calendar. 5 upcoming records. [Luma San Francisco](https://luma.com/sf)
- Calendar. 1 upcoming record. [Mission Robotics](https://luma.com/mission-robotics)

#### San Jose, CA

4 upcoming listings and 3 sources read.

Earliest upcoming listings

- Jan 11, 2027. [AI Tinkerers San Jose _ Demo Night · Jan. 11 🛠️🤖](https://san-jose.aitinkerers.org/p/ai-tinkerers-san-jose-_-monthly-meetup-jan-09)
- Jan 26, 2027. [Co-Founder Mixer Night · Jan. 26 🤖](https://san-jose.aitinkerers.org/p/co-founder-mixer-night-jan-26)
- Feb 8, 2027. [AI Tinkerers San Jose _ Demo Night · Feb. 8 🛠️🤖](https://san-jose.aitinkerers.org/p/ai-tinkerers-san-jose-_-demo-night-feb-8)

Monitored sources

- Calendar. 3 upcoming records. [AI Tinkerers San Jose](https://san-jose.aitinkerers.org/)
- Verified organizer date. 1 upcoming record. [NVIDIA GTC 2027](https://www.nvidia.com/gtc/)
- Linked event pages. 0 upcoming records. [GDG San Jose](https://gdg.community.dev/gdg-san-jose/)

Additional sources reviewed

- Co-located DeveloperWeek and AI DevWorld run Feb 9–11 at Santa Clara Convention Center. Santa Clara is a separate city, not San Jose. [AI DevWorld / DeveloperWeek](https://aidevworld.com/)

#### Seattle, WA

7 upcoming listings and 7 sources read.

Earliest upcoming listings

- Jan 12, 2027. [AI Dev Tools Track - Seattle - January 12](https://seattle.aitinkerers.org/p/ai-dev-tools-track-seattle-january-12)
- Jan 14, 2027. [Vol 06: Designing with AI, hosted by Amazon](https://luma.com/m4fot897)
- Jan 14, 2027. [AI Tinkerers Seattle: Physical AI — January 14th](https://seattle.aitinkerers.org/p/ai-tinkerers-seattle-physical-ai-embodiment-perception-physics-action)

Monitored sources

- Calendar. 3 upcoming records. [AI Tinkerers Seattle](https://seattle.aitinkerers.org/)
- Verified organizer date. 1 upcoming record. [Seattle AI Week 2027](https://www.seattleaiweek.com/)
- Organizer listing. 1 upcoming record. [GeekWire AI Summit](https://luma.com/1k0r3dlf)
- Verified organizer date. 1 upcoming record. [PyCascades 2027](https://2027.pycascades.com/)
- Calendar. 1 upcoming record. [Luma Seattle](https://luma.com/seattle)
- Calendar. 1 upcoming record. [Frontier Creatives](https://luma.com/FrontierCreatives)
- Calendar. 1 upcoming record. [GeekWire Events](https://luma.com/geekwire)

#### Washington, DC

3 upcoming listings and 4 sources read.

Earliest upcoming listings

- Jan 6, 2027. [AI Anonymous](https://luma.com/l5wdzyf4)
- Mar 23, 2027. [Washington DC Physical AI Workshop and Meetup](https://luma.com/washington-dc-physical-ai-workshop-and-meetup-mar)
- May 24, 2027 to May 25, 2027. [SCSP AI+ Expo 2027](https://expo.scsp.ai/)

Monitored sources

- Calendar. 0 upcoming records. [AI Tinkerers DC](https://dc.aitinkerers.org/)
- Calendar. 1 upcoming record. [Luma Washington, DC](https://luma.com/dc)
- Verified organizer date. 1 upcoming record. [SCSP AI+ Expo 2027](https://expo.scsp.ai/exhibit/)
- Calendar. 1 upcoming record. [AI Anonymous](https://luma.com/aianonymous)

Additional sources reviewed

- Current official homepage remains 2026. Earlier Eventbrite tours observed, no verified 2027 dates. [DC Startup & Tech Week](https://www.dcstw.com/)
- Current first-party event body and title still 2026. No verified 2027 date. [AWS Summit Washington, DC](https://aws.amazon.com/events/summits/washington-dc/)

### Online and cross-city sources

1 upcoming online listing. Cross-city organizer listings appear under their verified event location.

- 0 upcoming records. [AI Tinkerers Paper Club](https://paperclub.aitinkerers.org/)
- 12 upcoming records. [Voxel51 Events](https://luma.com/voxel51)
- 1 upcoming record. [LangChain Events](https://luma.com/langchain)
