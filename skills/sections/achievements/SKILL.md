---
name: section.achievements
description: "Chooses how certifications, awards and achievements are laid out: cards, compact rows, or grouped by kind."
---
# Achievements
## Purpose
This section lists credentials: certifications, awards and other achievements. The layout decides how they are grouped and how much room each gets.
## When to use
A portfolio with an achievements section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a title and a kind (certification, award or achievement), and optionally an issuer, a date and a link.
## Variant selection
Pick grouped when at least two kinds appear and there are four or more entries. Pick list for many short entries. Pick cards for a few. Grouped keeps the person's order inside each kind. When unsure, pick cards.
## Content rules
An entry with a link says it is source-linked; one without says it is self-reported. Those words are part of the layout and are never changed. No issuer, date or level is added.
## Visual hierarchy
The title leads, the issuer and date follow, and the verification note is last. The kind is a small tag.
## Responsive behavior
Cards fill two columns on a wide page and one on a narrow one. Rows and grouped lists are a single column at every width.
## Accessibility
Each title is an h3 and groups have an h3 of their own. Verification links name their target, and the kind tag is plain text.
## Design contract
The achievement layouts use theme tokens only. Allowed overrides: density, background, and cardSize for cards.
## Failure conditions
A achievements choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no entries.
## Fallback behavior
Use achievements.cards. A achievements section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"achievements","variantId":"achievements.grouped","overrides":{"density":"balanced"}}
```
