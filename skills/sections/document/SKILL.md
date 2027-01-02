---
name: section.document
description: "Chooses how a PDF is presented: an embedded viewer, a card with an open button, or a description beside the viewer."
---
# Document
## Purpose
This section presents one PDF, such as a report, a drawing or a paper. The layout decides whether it is read on the page or opened separately.
## When to use
A portfolio with a document section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Optional: data.file (a PDF), data.description, and whether the visitor may download it.
## Variant selection
Pick card for a long PDF or when the page should stay short. Pick split only when the description is a paragraph or more. Pick viewer otherwise. Without a file every layout shows the same upload notice. When unsure, pick viewer.
## Content rules
The description is shown as written. The card names the file by its real file name. Download appears only when the person allowed it.
## Visual hierarchy
In viewer and split the document is the content. In the card the file name leads and the open button is the primary action.
## Responsive behavior
Split puts the text beside the viewer from a portfolio width of about 900 pixels. The card keeps one column and its buttons wrap.
## Accessibility
The open and download buttons name the file they act on. The embedded viewer is the existing PDF viewer with its own controls. The card icon is decoration.
## Design contract
The document layouts use theme tokens only. Allowed overrides: density, background, and for the card also buttonStyle and buttonShape.
## Failure conditions
A document choice fails when the variant id is not in the menu, an override is not allowed for it.
## Fallback behavior
Use document.viewer. A document section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"document","variantId":"document.card","overrides":{"buttonShape":"pill"}}
```
