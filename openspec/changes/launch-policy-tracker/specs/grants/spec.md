# Spec Delta

## Purpose

A page of grants and funding for AI and technology in schools, kept current by the daily update.

## ADDED Requirements

### Requirement: Grants page
A grants page SHALL list grants for AI, AI literacy, computer science, education technology, digital equity, school cybersecurity, teacher training and research from federal, state and private funders. Open grants SHALL be listed soonest deadline first, then upcoming and rolling grants; closed grants SHALL be collapsed behind a button with a count.

#### Scenario: Closed grants
- **WHEN** a grant's status is Closed
- **THEN** it appears only after the visitor opens "Show closed grants"

### Requirement: Grant cards
Each grant SHALL show its funder type, jurisdiction, status (Open, Rolling, Opening soon, Closed), title linked to the official program page, deadline or opening date when known, funder, amount, who can apply, a two-sentence summary, how to apply and focus areas.

#### Scenario: Deadline soon
- **WHEN** an open grant's deadline is 12 days away
- **THEN** its card shows the deadline and "in 12 days"

### Requirement: Grant filters
Visitors SHALL filter grants by who can apply, focus area and funder type, and search by keyword, with the filters saved in the address.

#### Scenario: Teachers only
- **WHEN** a visitor chooses Teachers under Who can apply
- **THEN** only grants open to teachers are shown

### Requirement: Deadlines elsewhere on the site
Open grant deadlines in the next 30 days SHALL appear in the tracker's "Coming up" list, linked to the grant on the grants page, and in the calendar file. New and updated grants SHALL appear in the RSS feed.

#### Scenario: Grant deadline coming up
- **WHEN** a New York or federal grant closes in 10 days
- **THEN** it appears in "Coming up" as a grant deadline

### Requirement: Automatic closing
The publish step, with no AI, SHALL mark an open grant closed once its deadline has passed.

#### Scenario: Deadline passed
- **WHEN** the daily update runs the day after a grant's deadline
- **THEN** the grant moves to the closed list

### Requirement: Grant checks
The checks SHALL reject a grant with an unknown status, funder type, eligibility or focus value; an open grant without a deadline; a missing official link or source; a non-http(s) link; or contact details or credentials.

#### Scenario: Open without a deadline
- **WHEN** a grant is marked open but has no deadline
- **THEN** the check fails and nothing is published

### Requirement: Not an endorsement
The grants page SHALL say that listings are for information only, not endorsements, and that visitors should confirm details with the funder.

#### Scenario: Any visit
- **WHEN** a visitor opens the grants page
- **THEN** the note appears above the list

### Requirement: Safe display of grants
Grant text SHALL be displayed as plain text with http(s) links only.

#### Scenario: Markup in a grant title
- **WHEN** a grant title contains HTML
- **THEN** it is shown as text and nothing runs
