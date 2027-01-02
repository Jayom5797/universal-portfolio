---
name: section.publications
description: "Chooses how publications are laid out: a numbered list, grouped by year, or one card per publication."
---
# Publications
## Purpose
This section lists papers, articles and other publications. The layout decides whether they read as a list, a record by year, or cards.
## When to use
A portfolio with a publications section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a title, and optionally authors, a venue, a year, a summary, a DOI and a link.
## Variant selection
Pick by-year when five or more entries span several years. Pick cards for a few with short details. Years appear in the order they first occur in the person's list, so the list is not sorted. Entries with no year are under Undated. When unsure, pick list.
## Content rules
Authors, venues, years and DOIs are shown as written, and a DOI is linked to doi.org only when entered. No citation count or ranking is added. The read link appears only when a link exists.
## Visual hierarchy
The title leads, the authors and venue follow, and the summary and links are last. In by-year the year leads the row.
## Responsive behavior
By-year puts the year beside the entries from a portfolio width of about 640 pixels and above them otherwise. Cards fill as many columns as fit.
## Accessibility
Each title is a heading, and the year groups have an h3. Links are named by their text, including the DOI.
## Design contract
The publication layouts use theme tokens only. Allowed overrides: density, background, and cardSize for cards.
## Failure conditions
A publications choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no publications.
## Fallback behavior
Use publications.list. A publications section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"publications","variantId":"publications.by-year","overrides":{"density":"balanced"}}
```
