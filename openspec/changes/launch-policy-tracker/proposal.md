# Proposal: Launch the AI Guidance and Policy Tracker

## Summary

AI and screen time in schools are among the busiest areas of education policy. In a single month, New York and Washington can produce new bills, agency guidance, executive orders, hearings, Board of Regents discussions and press conferences, and the news coverage of each arrives scattered across dozens of outlets. Educators and advocates struggle to answer three questions:

1. **What is happening, and where does it stand?**
2. **What is coming up that we can act on?**
3. **Who do we contact?**

The **AI Guidance and Policy Tracker** is a free public website that answers them, kept brief and sourced. It is published with the New York State Artificial Intelligence Consortium (NYSAIC) and updated automatically every morning. New York and federal policy come first.

## How it works

1. **Gather.** Every morning, a plain script (no AI) pulls official records: New York bills from Open States, federal bill actions from Congress.gov and federal rules and notices from the Federal Register. Keys for these free services are kept as GitHub secrets; if one is missing, the step is skipped.
2. **Research and write.** An AI research assistant (Anthropic's Claude) reads those records, searches public sources for guidance, hearings, meetings, press events and news, and updates the site's data file. It writes facts and neutral next steps only.
3. **Check.** An automated check, with no AI, verifies the update: every entry has a known type, status and source, links are http(s), no personal contact details or credentials appear, and statuses follow the allowed lists. If any check fails, nothing is published and yesterday's information stays up.
4. **Publish.** The site refreshes on its own. Each day's update is one saved change that can be viewed and undone. A maintainer reviews each day's changes.

## What changes

- **A tracker page** led by **"Coming up"**: hearings, meetings, comment deadlines, effective dates and votes in the next 30 days, each with its date, time, place and livestream when known.
- **Policy entries** of four kinds, each with its own status:

  | Kind | Statuses |
  |---|---|
  | Bill | Introduced, In committee, Passed one chamber, Passed both chambers, Signed into law, Vetoed, Died |
  | Guidance, executive action or rule | Proposed, Open for comment, Final, In effect, Rescinded |
  | Event (hearing, meeting, press conference) | Scheduled, Held, Postponed |

- **Filters** by jurisdiction (New York, Federal, other states), kind, topic and status, plus text search. Topics include AI guidance, AI literacy, student data privacy, deepfakes, AI chatbots and minors, academic integrity, teacher training, procurement, phones and screen time, and kids' online safety.
- **A detail page for every entry**: at a glance, summary, why it matters for schools, what to watch next, how to engage, sponsors and committee, timeline and sources.
- **A "Top AI in education news" page**: short summaries in our own words, with the outlet, date and a link.
- **A "Grants for AI and technology in education" page**: open, rolling and upcoming funding from federal, state and private funders, with deadlines, amounts, eligibility and links to apply. Deadlines also appear in "Coming up" and the calendar, and closed grants close automatically.
- **A "Find your elected officials" page** that links to official lookup tools (U.S. House, U.S. Senate, New York State Senate and Assembly, Board of Regents, Open States). The site never asks for an address.
- **Feeds**: an RSS feed for newsletters and digest emails, and a calendar file of upcoming dates that members can subscribe to.
- **NYSAIC styling**: the look, typefaces, colors and Auto/Light/Dark appearance control of nysaic.org, so the tracker can be published there.

## Out of scope

- NYSAIC positions (support, oppose, watching). The data format leaves room for a position set by a person; the AI never writes one. Deciding whether to show positions publicly is a separate change.
- States other than New York beyond occasional nationally significant items. More states can follow once the daily feed proves reliable.
- Accounts, sign-in, comments, forms, email sending or storing visitor information.
- Copying news articles or paywalled text.
- Legal advice.

## Risks

- **Accuracy.** AI-written summaries can be wrong. Mitigations: official records first, sources on every entry, a footer disclaimer, a corrections link and daily human review.
- **Neutrality.** Advocacy suggestions could read as taking sides. Mitigation: "how to engage" lists neutral actions (contact, testify, comment) and the AI is instructed never to argue for or against.
- **Privacy.** Entries name adults only in their public roles; no student information; no visitor data is collected; the officials page links out instead of collecting addresses.
- **Nonprofit lobbying rules.** If NYSAIC's foundation is a 501(c)(3), publicly urging action on specific bills may count toward lobbying limits. Facts-only entries keep that risk low; confirm before adding positions.
- **Public exposure.** Everything in the repository is public. API keys live only in GitHub secrets.
