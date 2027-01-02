---
name: section.equipment
description: "Chooses how machines and equipment are laid out: picture cards, rows with specifications, or a table."
---
# Equipment
## Purpose
This section lists the machines and equipment a person is trained on. The layout decides how much each one shows and how easily they can be compared.
## When to use
A portfolio with an equipment section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a name, and optionally a specification, notes and an image. Optional: data.intro.
## Variant selection
Pick table when most machines have a specification and there are six or more. Pick grid when most have a photo. Pick list for the mixed case. A machine with no photo is never given a placeholder picture. When unsure, pick grid.
## Content rules
Names, specifications and notes are shown as entered, and no capacity, brand or tolerance is added. The intro sits above every layout.
## Visual hierarchy
The name leads, the specification is in monospace and the accent colour, and the notes are muted. In the table each column has a header.
## Responsive behavior
The grid uses two to four columns by width. Below a portfolio width of about 640 pixels the table turns each row into a labelled block.
## Accessibility
The table has column headers and row headers, and on a narrow page each cell keeps its label. Pictures are decorative because the name is beside them.
## Design contract
The equipment layouts use theme tokens only. Allowed overrides: density, background, and cardSize for the grid.
## Failure conditions
A equipment choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no machines.
## Fallback behavior
Use equipment.grid. A equipment section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"equipment","variantId":"equipment.table","overrides":{"density":"compact"}}
```
