---
name: section.links
description: "Chooses how a list of links is laid out: cards, rows with the address shown, or a row of buttons."
---
# Links
## Purpose
This section gathers links the person wants to share. The layout decides whether they read as cards, as rows with addresses, or as buttons.
## When to use
A portfolio with a links section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with an address and optionally a label and a description. A link with no address is not shown.
## Variant selection
Pick buttons for a few short links. Pick list when the address helps the visitor judge where it leads. Pick grid when most links have a description. When unsure, pick grid.
## Content rules
Labels and descriptions are shown as entered. A link with no label shows its address. Nothing is added about what a link contains.
## Visual hierarchy
The label leads, the description follows, and the address is last and small. Buttons keep the label first and the description inside.
## Responsive behavior
The grid fills as many columns as fit the card size. Rows are one column, and buttons wrap onto new lines and never widen the page.
## Accessibility
Each link is one anchor named by its label and description, and it shows a visible focus outline. External links open in a new tab with a safe rel value.
## Design contract
The link layouts use theme tokens only. Allowed overrides: density, background, cardSize for the grid, and buttonShape for buttons.
## Failure conditions
A links choice fails when the variant id is not in the menu, an override is not allowed for it, or no link has an address.
## Fallback behavior
Use links.grid. A links section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"links","variantId":"links.buttons","overrides":{"buttonShape":"pill"}}
```
