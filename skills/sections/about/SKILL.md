---
name: section.about
description: "Chooses how the about text is laid out: plain prose, the heading beside the text, or a large lead paragraph with columns."
---
# About
## Purpose
The about section is the person's own account of who they are. The layout decides how it reads: one column, beside its heading, or with a lead.
## When to use
A portfolio with an about section, when the person asks for a different reading style or the design of the page is regenerated.
## Inputs
Required: data.body, the person's text, with blank lines between paragraphs. Nothing else is read.
## Variant selection
Pick lead only when there are three or more paragraphs; with one paragraph it is just larger text. Pick aside for two or more paragraphs on a page that is wide enough. For one short paragraph, pick prose. When unsure, pick prose.
## Content rules
The text is shown exactly as written. The lead layout sets the person's first paragraph large and never rewrites, shortens or picks a sentence from it. Line breaks inside a paragraph are kept.
## Visual hierarchy
Heading, then the text. In lead, the first paragraph outweighs the rest; in aside, the heading sits level with the first line of text.
## Responsive behavior
Aside and the two text columns of lead apply from a portfolio width of about 770 pixels. Below that every layout is a single column.
## Accessibility
Paragraphs are plain p elements in reading order, and the heading stays the section's h2 in every layout. Text keeps 4.5:1 contrast.
## Design contract
The about layouts draw only with theme tokens, so all themes, accents and modes work. Allowed overrides: density, background. Alignment and button options do not apply to prose.
## Failure conditions
A about choice fails when the variant id is not in the menu, an override is not allowed for it, or the text is empty.
## Fallback behavior
Use about.prose. A about section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"about","variantId":"about.lead","overrides":{"density":"spacious"}}
```
