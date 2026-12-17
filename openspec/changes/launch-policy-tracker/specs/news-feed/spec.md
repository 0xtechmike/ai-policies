# Spec Delta

## Purpose

A separate page of top AI-in-education news, kept short.

## ADDED Requirements

### Requirement: News page
A news page SHALL list stories newest first with the date, outlet, headline, a summary of at most two sentences in our own words, the jurisdiction and topics, and a link to the original. It SHALL show the 30 most recent stories and filter by jurisdiction and topic.

#### Scenario: Read a story
- **WHEN** a visitor selects a story's headline
- **THEN** the original article opens on the publisher's site

### Requirement: No copied articles
News entries SHALL NOT include article text beyond the headline and a short quotation.

#### Scenario: Long quotation
- **WHEN** a news summary exceeds 400 characters
- **THEN** the automated check fails and the update is not published

### Requirement: Safe display of news
News text SHALL be displayed as plain text with http(s) links only.

#### Scenario: Markup in a headline
- **WHEN** a headline contains HTML
- **THEN** it is shown as text
