---
name: section.resources
description: "Chooses how shared resources are laid out: a card grid, compact rows, or groups by audience."
---
# Resources
## Purpose
This section shares the handouts, templates and links a person has made. The layout decides whether they read as cards, rows or groups by audience.
## When to use
A portfolio with a resources section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a title, and optionally an audience, a description, a PDF file and a link.
## Variant selection
Pick by-audience when five or more resources are for two or more audiences. Pick list for many short ones. Groups follow the order in which each audience first appears. Resources with no audience are under Other. When unsure, pick grid.
## Content rules
Titles, audiences and descriptions are shown as entered. A file or link appears only when one is given, and nothing is labelled free, paid or recommended.
## Visual hierarchy
The title leads, the description follows, and the links are last. The audience is a tag, or the group heading in by-audience.
## Responsive behavior
The grid fills as many columns as fit the card size. Rows and audience groups are a single column at every width.
## Accessibility
Each resource title is a heading. File links say the file name, and a resource with both a file and a link shows both.
## Design contract
The resource layouts use theme tokens only. Allowed overrides: density, background, and cardSize for the grid.
## Failure conditions
A resources choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no resources.
## Fallback behavior
Use resources.grid. A resources section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"resources","variantId":"resources.by-audience","overrides":{"density":"balanced"}}
```
