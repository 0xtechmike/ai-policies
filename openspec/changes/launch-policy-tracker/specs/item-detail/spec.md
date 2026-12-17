# Spec Delta

## Purpose

The page for one bill, policy or event, with what advocates need to act.

## ADDED Requirements

### Requirement: Detail sections
Each entry SHALL have its own page, reached from its card, with sections in this order: At a glance (kind, jurisdiction, status, bill number, session, committee, key dates), Summary, Why it matters for schools, What to watch, How to engage, Sponsors, Timeline and Sources. Sections without content SHALL be left out.

#### Scenario: Open a bill
- **WHEN** a visitor opens a bill's page
- **THEN** they see its status, bill number, sponsors, timeline and sources

### Requirement: Engagement help
The How to engage section SHALL list the entry's neutral actions and link to the Find your elected officials page. When the entry has an upcoming date, the page SHALL show it with an option to add it to a calendar.

#### Scenario: Comment period open
- **WHEN** a rule is open for comment
- **THEN** the page shows the comment deadline and the official comment link from its sources

### Requirement: Neutral notes
The page SHALL note that entries describe policies without taking positions and are not legal advice.

#### Scenario: Any detail page
- **WHEN** a visitor reads an entry's engagement section
- **THEN** a note says the tracker does not take positions

### Requirement: Unknown entry
An address with an unknown entry ID SHALL show a message and a link back to the tracker.

#### Scenario: Old link
- **WHEN** a visitor opens a link to an entry that no longer exists
- **THEN** they see that it was not found and a link to the tracker

### Requirement: Safe display on detail pages
Detail text SHALL be displayed as plain text; sponsor and source links SHALL be shown only when they are http or https.

#### Scenario: Unsafe link
- **WHEN** a source URL starts with `javascript:`
- **THEN** it is shown as text, not as a link
