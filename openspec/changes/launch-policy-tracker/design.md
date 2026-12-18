# Design

## Context

This project reuses the approach of EdTech Security Watcher, a sister site that has run daily since December 2026: static files, one data file, a daily GitHub Actions workflow with a research job and a separate publish job, and automated checks that the AI cannot change. What is new here is the content model (bills, guidance, events and news instead of incidents), official data sources, feeds, and NYSAIC's visual style.

Constraints:
- The maintainer is not a programmer.
- Hosting must be free or close to it, and the site must work both on Netlify and inside a folder of nysaic.org.
- Everything in the repository is public permanently.

## Goals / Non-Goals

**Goals**
- Meet every requirement in the six specs with a few plain files.
- Official records first; the AI summarizes and connects them.
- Keep safety checks outside the AI's reach.

**Non-goals**
- Frameworks, build tools, databases, accounts or forms.
- Positions on bills (see proposal, Out of scope).

## Decisions

### 1. One data file is the source of truth
`public/data/tracker.json` holds `items` (bills, guidance, executive actions, rules, events) and `news`. The page reads it in the browser. Each day's changes appear as one readable diff and one revert undoes them.

### 2. Relative links everywhere
Every page, script, style, font and data link is relative, so the `public/` folder can be copied into any folder of nysaic.org (for example `/policy/`) without edits. Detail pages use hash routes (`#/i/<id>`), which need no server rules.

### 3. NYSAIC look, rebuilt locally
The styles follow nysaic.org: Sora for headings, Manrope for text, NYSAIC navy and blue, the gold top border, rounded cards, meeting-style date blocks and the Auto/Light/Dark appearance control (Auto switches to dark from 6 p.m. to 7 a.m.). The fonts are self-hosted under the SIL Open Font License. The appearance choice uses the same browser storage key as nysaic.org, so a visitor's choice carries over when the tracker is served from nysaic.org. No files are loaded from other sites.

### 4. Security headers
A strict Content-Security-Policy (`default-src 'self'`, no inline scripts, `object-src 'none'`, `frame-ancestors 'none'`), nosniff, no referrer, and no caching of the data file. All AI-written text is inserted with `textContent`; links must be http(s).

### 5. Official data, then AI
`scripts/fetch_official.py` runs before the AI with no AI involvement. It writes `work/official.json` with:
- **Open States** (key `OPENSTATES_API_KEY`): New York bills matching AI, screen-time and online-safety terms, with latest actions and sponsors.
- **Congress.gov** (key `CONGRESS_API_KEY`, a free api.data.gov key): latest actions for each federal bill already tracked.
- **Federal Register** (no key): recent documents mentioning artificial intelligence from the Department of Education and the Federal Trade Commission, with comment deadlines.

A missing key or a failed request skips that source with a warning; the AI then relies on web search.

### 6. Daily workflow
Job 1 (research, read-only token) fetches official records, then runs Claude with `Read`, `WebSearch`, `WebFetch`, `Edit` on the data file only, and one command, the data checker, so it can fix its own mistakes before finishing; at most 120 turns and 45 minutes. (The first two launch runs failed the publish checks on one overlong field each, because the AI could not run the checker.) A step fails the run if any other file changed. Job 2 (publish, no AI) validates the data, sets the date, builds `feed.xml` and `calendar.ics`, and commits as the GitHub Actions bot.

### 7. Checks (`scripts/check_data.py`)
Required fields per kind; allowed kinds, statuses, topics and jurisdictions; ISO dates; unique IDs; http(s) links only; at least one source per entry; text length limits; no email addresses, phone numbers or credential-looking strings; no position fields written by the AI; news summaries under 400 characters.

### 8. Feeds
`scripts/build_feeds.py` writes an RSS 2.0 feed of new and changed entries and news (latest 40), and an iCalendar file of upcoming dates. Both are plain text generated from the checked data.

## Risks / Trade-offs

- **API keys may lag.** The site works without them, with less complete bill coverage.
- **Search-only verification.** The AI may not be able to open some official pages; sources must still be real links. A monthly link check catches broken ones.
- **Single data file.** Fine for a few hundred entries; revisit near 1 MB.

## Future work

- More states, one at a time.
- NYSAIC positions, set by a person, if the group decides to publish them.
- A weekly digest email built from the RSS feed in NYSAIC's newsletter tool.
