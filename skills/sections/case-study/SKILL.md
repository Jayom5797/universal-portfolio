---
name: section.case-study
description: "Chooses how a case study is laid out: text with a side column of image and facts, a top-to-bottom narrative, or three columns."
---
# Case study
## Purpose
A case study tells one project in depth: the context, the approach and the outcome. The layout decides how the parts and the facts are arranged.
## When to use
A portfolio with a case study section, when the person asks for a different arrangement or the design of the page is regenerated.
## Inputs
Required: data.heading. Optional: role, context, approach, outcome, tools, a lead image, and up to eight facts, each a label and a value.
## Variant selection
Pick narrative for long written parts, and columns only when context, approach and outcome are each short. Pick split when there is an image and facts. Parts that are missing are left out in every layout. When unsure, pick split.
## Content rules
The three parts keep their order: context, approach, outcome. Labels come from the field names and are not reworded. Facts are shown as the person wrote them, and nothing is summed, scored or invented.
## Visual hierarchy
Title first, then role, then the parts. The facts are secondary: a side table in split, a strip in narrative, a row under the columns in columns.
## Responsive behavior
Split and the columns apply from a portfolio width of about 770 pixels, and narrative labels sit beside the text from about 770 as well. Below that everything stacks.
## Accessibility
The project name is an h3 and each part has an h4 label. The image is decorative in narrative and columns because the name is beside it. Facts are a description list.
## Design contract
The case study layouts use theme tokens only. Allowed overrides: density, background, and cardSize for three columns, which sets the narrowest column.
## Failure conditions
A case study choice fails when the variant id is not in the menu, an override is not allowed for it, or the case study has no project name.
## Fallback behavior
Use case-study.split. A case study section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"caseStudy","variantId":"case-study.narrative","overrides":{"density":"spacious"}}
```
