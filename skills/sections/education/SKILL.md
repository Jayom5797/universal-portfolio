---
name: section.education
description: "Chooses how education is laid out: a simple list, one card per entry, or a vertical timeline."
---
# Education
## Purpose
The education section lists degrees, courses and schools. The layout decides whether they read as a plain list, cards or a timeline.
## When to use
A portfolio with an education section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a degree, and optionally an institution, start and end dates and notes.
## Variant selection
Pick list for one or two entries. Pick timeline when dates exist for three or more. Pick cards when entries carry notes. Entries keep the person's order. When unsure, pick list.
## Content rules
Show only the degree, institution, dates and notes entered. Grades, honours and years are never added. An entry with no end date is shown with its start only.
## Visual hierarchy
The degree leads, the institution comes next, and the notes are last and muted. Dates are small and secondary.
## Responsive behavior
The list wraps its dates under the degree when the line is too short. Cards fill as many columns as fit, and the timeline is one column at every width.
## Accessibility
Each degree is an h3. The timeline is an ordered list and its line and dots are decoration. Dates are plain text with 4.5:1 contrast.
## Design contract
The education layouts use theme tokens only. Allowed overrides: density, background, and cardSize for cards.
## Failure conditions
A education choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no education entries.
## Fallback behavior
Use education.list. A education section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"education","variantId":"education.timeline","overrides":{"density":"compact"}}
```
