# Spec Delta

## Purpose

The automated morning update and the checks that guard it.

## ADDED Requirements

### Requirement: Daily schedule
The update SHALL run every morning before the school day and on demand, and runs SHALL never overlap.

#### Scenario: Manual run
- **WHEN** the maintainer selects "Run workflow"
- **THEN** a full update runs

### Requirement: Official records first
Before the AI step, a script with no AI SHALL gather New York bills from Open States, federal bill actions from Congress.gov and federal documents from the Federal Register, skipping any source whose key is missing or that fails.

#### Scenario: Missing key
- **WHEN** the Open States key is not set
- **THEN** that source is skipped with a warning and the run continues

### Requirement: Limited AI access
The AI step SHALL be able to read the project, search the web, edit only the data file and run only the data checker (`python3 scripts/check_data.py`), so it can find and fix its own mistakes. It SHALL have no other commands and no write credentials. The run SHALL fail if any other file changed.

#### Scenario: Self-check before finishing
- **WHEN** the AI's edit leaves a field over its length limit
- **THEN** the AI runs the checker, sees the problem and fixes it before the publish step

#### Scenario: Extra file changed
- **WHEN** the research step changes a file other than the data file
- **THEN** the run fails and nothing is published

### Requirement: Content rules for the AI
The AI SHALL write facts and neutral actions only, never positions; update existing entries instead of duplicating them; cite at least one source per entry, official first; name adults only in public roles; and record no student information.

#### Scenario: Existing bill gets a new action
- **WHEN** a tracked bill moves out of committee
- **THEN** the existing entry's status and timeline are updated and no new entry is created

### Requirement: Checks before publishing
A check with no AI SHALL reject the update if any entry has an unknown kind, status, topic or jurisdiction; a bad date; a duplicate ID; a non-http(s) link; no source; an email address, phone number or credential-looking text; a position field; or text over its length limit. A rejected update publishes nothing.

#### Scenario: Unsafe link
- **WHEN** an entry has a `javascript:` link
- **THEN** the check fails and yesterday's data stays up

### Requirement: Feeds built after checks
After the checks pass, the publish step SHALL build the RSS feed and the calendar file from the checked data and save the day's changes as one commit.

#### Scenario: New hearing
- **WHEN** a new hearing passes the checks
- **THEN** it appears in the calendar file
