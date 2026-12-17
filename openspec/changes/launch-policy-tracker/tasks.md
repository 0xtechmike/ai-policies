# Tasks

## 1. Launch data

- [x] 1.1 Research current New York items (bills, NYSED and Regents, Governor, Attorney General rules, hearings, upcoming dates). Verify every item has an official or established-news source found in search results.
- [x] 1.2 Research current federal items (executive orders, Education Department guidance and grant priorities, FTC rules and studies, bills in Congress, hearings) and a few nationally significant state items. Verify the same way.
- [x] 1.3 Research the past six weeks of top AI-in-education news, with confirmed publication dates and summaries in our own words.
- [x] 1.4 Merge into `public/data/tracker.json` with one entry per bill (companion bills combined). Verify unique IDs and that `scripts/check_data.py` passes.
- [ ] 1.5 Maintainer review of the launch entries, especially the items the research flagged as uncertain (see the launch notes in the pull request or commit message).

## 2. Checks and daily workflow

- [x] 2.1 Write `scripts/check_data.py` with every rule in design Decision 7. Verify that it passes the launch data and fails one broken copy per rule (`scripts/test_check_data.py`).
- [x] 2.2 Write `scripts/fetch_official.py` (Open States, Congress.gov, Federal Register) with keys sent in headers and each source skipped on a missing key or failure. Verify that it runs with no keys and writes `work/official.json`.
- [x] 2.3 Write `scripts/daily_prompt.md` covering every daily-update requirement, including neutrality, privacy and duplicates.
- [x] 2.4 Write `.github/workflows/daily.yml` with the research and publish jobs (design Decision 6) and `scripts/prepare_publish.py`, which stamps new and changed entries in plain code. Verify by unit test that the AI cannot set `added` or `updated` dates.
- [x] 2.5 Write `scripts/build_feeds.py` for `feed.xml` and `calendar.ics`. Verify the RSS parses as XML, escapes markup, and calendar lines are folded at 75 octets.
- [x] 2.6 Add `.github/workflows/checks.yml` to run the checks and tests on every push.

## 3. Website

- [x] 3.1 Build `index.html`, `news.html`, `officials.html` and `about.html` with relative links only, `app.js`, `styles.css` and `theme.js`. Verify the site works when served from a `/policy/` folder with the Content-Security-Policy applied and no console errors.
- [x] 3.2 Match nysaic.org: Sora and Manrope (self-hosted, with the license), colors, gold top border, cards, date blocks and the Auto/Light/Dark control using nysaic.org's saved setting. Verify Auto shows dark at 9 p.m. and light at 10 a.m.
- [x] 3.3 Verify safe display: markup in titles, summaries and headlines shows as text, and `javascript:` links are not links, on the tracker, detail and news pages.
- [x] 3.4 Verify filters write to the address and a shared address restores them; Clear filters resets; closed entries are collapsed with a count.
- [x] 3.5 Verify accessibility: no serious or critical axe findings in light and dark on every page; skip link; no sideways scrolling at 360 pixels.
- [x] 3.6 Verify the officials page links only to official lookup tools and asks for no personal information.

## 4. Go live

- [ ] 4.1 Give the Claude GitHub App access to this repository, or push from a computer, so the launch commit can be pushed.
- [ ] 4.2 Add the `ANTHROPIC_API_KEY` repository secret. Add `OPENSTATES_API_KEY` and `CONGRESS_API_KEY` (free) when available.
- [ ] 4.3 Create the Netlify site from this repository (publish folder `public`), then set the `SITE_URL` repository variable to its address so feed links are correct.
- [ ] 4.4 Run the daily workflow once by hand and review the research notes and the change.
- [ ] 4.5 Publish under nysaic.org: either copy `public/` into a folder of nysaic.org, or point a subdomain (for example `policy.nysaic.org`) at the Netlify site. Update `SITE_URL`.
- [ ] 4.6 Turn on GitHub secret scanning and push protection.
- [ ] 4.7 Check that no personal information or credentials are in the repository: search for email addresses, phone numbers and key patterns, and confirm `check_data.py` passes.
