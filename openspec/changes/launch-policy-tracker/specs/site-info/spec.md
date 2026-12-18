# Spec Delta

## Purpose

The site-wide information and style that make the tracker trustworthy and fit nysaic.org.

## ADDED Requirements

### Requirement: Disclaimer on every page
Every page footer SHALL say that entries are written by AI from public sources, published before a person reviews them, take no positions and are not legal advice, and SHALL link to the About page and to a way to report corrections.

#### Scenario: Any page
- **WHEN** a visitor views any page
- **THEN** the disclaimer and the About and corrections links appear in the footer

### Requirement: About page
An About page SHALL explain who publishes the tracker, how and when it is updated, the AI disclosure, the official data sources, the status definitions, the neutrality and sourcing rules, the corrections policy and visitor privacy (no accounts or forms, and visit counting through Google Tag Manager).

#### Scenario: Status meanings
- **WHEN** a visitor wonders what "Passed one chamber" means
- **THEN** the About page defines it

### Requirement: NYSAIC style
The site SHALL follow nysaic.org's typefaces, colors, header with gold top border, rounded cards and Auto/Light/Dark appearance control, with self-hosted fonts and no files from other sites.

#### Scenario: Evening visit on Auto
- **WHEN** a visitor on the Auto setting opens the site after 6 p.m.
- **THEN** the dark appearance is shown

### Requirement: Works inside nysaic.org
All links between the site's own files SHALL be relative, so the site works when copied into a folder of nysaic.org.

#### Scenario: Served from a folder
- **WHEN** the site is served from `/policy/`
- **THEN** every page, style, script, font and data file loads

### Requirement: Accessibility
The site SHALL meet WCAG 2.2 AA: keyboard access with visible focus, sufficient contrast in both appearances, 44-pixel touch targets, no sideways scrolling at 360 pixels wide, and respect for reduced motion.

#### Scenario: Keyboard only
- **WHEN** a visitor uses only the keyboard
- **THEN** every control and link can be reached and shows focus
