# AI Guidance and Policy Tracker

A free public website that tracks laws, guidance, rules, hearings, meetings and press events about **AI and screen time in schools**, New York and federal first, plus a feed of top AI-in-education news. Published with the [New York State Artificial Intelligence Consortium (NYSAIC)](https://nysaic.org/).

- **Coming up:** hearings, meetings, deadlines and start dates in the next 30 days
- **Every entry:** status, summary, why it matters for schools, what to watch, how to engage, sponsors, timeline and sources
- **News:** short summaries in our own words, with links to the original stories
- **Grants:** open, rolling and upcoming funding for AI, computer science, ed tech and school cybersecurity, with deadlines in "Coming up" and the calendar
- **Find your elected officials:** links to official lookup tools; the site never asks for an address
- **Feeds:** `feed.xml` (RSS, for readers and newsletter digests) and `calendar.ics` (subscribe in Outlook or Google Calendar)

Live site: https://aiedpolicies.netlify.app/

Entries are written by an AI assistant from public sources every morning, checked automatically, and reviewed by a person after publishing. They describe policies without taking positions and are not legal advice.

## How it works

| Step | What happens | AI? |
|---|---|---|
| Gather | `scripts/fetch_official.py` pulls New York bills (Open States), federal bill actions (Congress.gov) and Federal Register documents | No |
| Research | Claude reads those records and the web, and edits only `public/data/tracker.json`, following `scripts/daily_prompt.md` | Yes |
| Check | `scripts/check_data.py` rejects unknown statuses, bad dates, missing sources, unsafe links, contact details, credentials and position fields | No |
| Publish | `scripts/prepare_publish.py` stamps new and changed entries, builds the feeds and commits the day's change | No |

The workflow is `.github/workflows/daily.yml` (5:30 a.m. Eastern, plus a "Run workflow" button). `checks.yml` runs the checks and tests on every push.

## Files

```
public/                 the website (plain files, no build step)
  index.html            tracker
  news.html             news
  grants.html           grants for AI and technology in education
  officials.html        find your elected officials
  about.html            about, statuses and policies
  app.js, styles.css, theme.js, fonts/, assets/
  data/tracker.json     all entries, news and grants (the source of truth)
  feed.xml, calendar.ics  built by the publish step
scripts/                checks, official records, publish step, feeds, AI instructions, tests
openspec/               the plan: proposal, design, specs and tasks
netlify.toml            Netlify settings and security headers
```

## Setup

1. **Secrets** (Settings → Secrets and variables → Actions):
   - `ANTHROPIC_API_KEY` (required)
   - `OPENSTATES_API_KEY`: free at open.pluralpolicy.com (optional; adds New York bill records)
   - `CONGRESS_API_KEY`: free api.data.gov key from api.congress.gov (optional; adds federal bill actions)
2. **Variable** `SITE_URL`: the site's public address, used in feed links.
3. **Netlify:** new site from this repository, publish directory `public`, no build command.
4. **On nysaic.org:** copy the `public/` folder into any folder (for example `/policy/`). All links are relative, and the Auto/Light/Dark choice is shared with nysaic.org. Or point a subdomain at the Netlify site.

Never paste keys into issues, files or chat. They belong only in GitHub secrets.

## Review each daily run

1. Open **Actions → Daily update** and read the **Research notes** on the run's summary page.
2. Open the day's commit and skim the changes to `public/data/tracker.json`.
3. To undo a day, revert its commit. To fix one entry, edit the file on GitHub; the checks run on every push.

## Run checks locally

```bash
python3 scripts/check_data.py
python3 -m unittest discover -s scripts -p "test_*.py"
```

## Privacy

No accounts, forms or ads. Google Tag Manager counts visits; no other third-party files load. Entries name adults only in their public roles and never include student information, following the spirit of New York Education Law 2-d. Corrections: use the issue forms.

## License

Code: see `LICENSE`. Fonts: Sora and Manrope, SIL Open Font License (`public/fonts/OFL.txt`).
