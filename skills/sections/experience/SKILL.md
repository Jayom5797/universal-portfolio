---
name: section.experience
description: "Chooses how work experience is laid out: a vertical timeline, dated rows, or one card per role."
---
# Experience
## Purpose
The experience section lists the roles a person has held. The layout decides whether it reads as a timeline, a resume list or a set of cards.
## When to use
A portfolio with an experience section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a role, and optionally an organisation, start and end dates and a summary.
## Variant selection
Pick rows when most roles have dates. Pick cards when dates are missing or summaries are short. Pick timeline for a short career story. Entries keep the person's order and are never sorted by date. When unsure, pick timeline.
## Content rules
Show only the role, organisation, dates and summary the person entered. A missing organisation or date is left out, and a role with no end date is not labelled as current.
## Visual hierarchy
The role is the heading of each entry, the organisation second, the dates third. In rows the dates lead the eye on the left.
## Responsive behavior
Rows put the dates beside the text from a portfolio width of about 640 pixels and stack them above it on narrow pages. Cards fill as many columns as fit.
## Accessibility
Entries are list items in an ordered list and each role is an h3. The timeline dots are decoration with no text. Dates are plain text.
## Design contract
The experience layouts use theme tokens only. Allowed overrides: density, background, and cardSize for cards.
## Failure conditions
A experience choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no experience entries.
## Fallback behavior
Use experience.timeline. A experience section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"experience","variantId":"experience.rows","overrides":{"density":"balanced"}}
```
