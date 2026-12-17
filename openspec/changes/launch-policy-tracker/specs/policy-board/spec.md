# Spec Delta

## Purpose

The tracker's main page: what is coming up, what is moving, and filters to find entries.

## ADDED Requirements

### Requirement: Coming up
The tracker page SHALL open with a "Coming up" list of the dated items in the next 30 days, soonest first: scheduled events, comment deadlines, votes and effective dates. A 30-day window keeps the list useful across legislative recesses and holidays. Each SHALL show a date block, the title, the jurisdiction, the time and place when known, and a livestream link when known. When nothing is scheduled, it SHALL say so and point to the full list.

#### Scenario: A hearing next week
- **WHEN** an event is scheduled 5 days from the data date
- **THEN** it appears under "Coming up" with its date, time and place

#### Scenario: Nothing scheduled
- **WHEN** no dated item falls in the next 30 days
- **THEN** the section says nothing is scheduled and links to the full list

### Requirement: Entry groups
Entries SHALL be grouped as "Moving now" (bills before a final outcome; guidance, executive actions and rules that are proposed or open for comment; scheduled events), "In effect" (signed laws; final or in-effect policies) and "Closed" (vetoed, died, rescinded, held or postponed events). The Closed group SHALL be collapsed behind a button that shows its count.

#### Scenario: A bill is signed
- **WHEN** a bill's status changes to Signed into law
- **THEN** it moves from "Moving now" to "In effect"

### Requirement: Entry cards
Each card SHALL show the kind, jurisdiction, status, title, a one-sentence status note, topics, the next date when there is one, and markers for entries added or changed on the data date. Bills SHALL show their progress through the bill stages.

#### Scenario: Bill progress
- **WHEN** a bill has passed one chamber
- **THEN** its card shows the first stages as complete and the rest as not yet reached

### Requirement: Filters and search
Visitors SHALL filter by jurisdiction (New York and federal by default; New York, Federal, other states, All), kind, topic and status, and search titles, bill numbers and summaries. Filters SHALL be reflected in the address so a filtered view can be shared.

#### Scenario: Shared filter
- **WHEN** a visitor filters to Federal and Phones and screen time and copies the address
- **THEN** another visitor opening that address sees the same filtered view

### Requirement: Safe display of AI-written content
All entry text SHALL be displayed as plain text, and only http and https links SHALL be shown as links.

#### Scenario: Markup in a title
- **WHEN** an entry title contains `<script>` or an HTML tag
- **THEN** the tag shows as text and nothing runs
