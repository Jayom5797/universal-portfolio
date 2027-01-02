---
name: section.text
description: "Chooses how a free text section is laid out: plain prose, flowing columns, or a callout panel."
---
# Text
## Purpose
A text section holds any words the person wants on the page that the other sections do not fit. The layout sets how much weight they get.
## When to use
A portfolio with a text section, when the person asks for a different look for it or the design of the page is regenerated.
## Inputs
Required: data.body, the person's text, with blank lines between paragraphs.
## Variant selection
Pick columns for four or more paragraphs, because short text leaves one column empty. Pick callout for a short text that should stand apart. When unsure, pick prose.
## Content rules
The text is shown as written, in the person's order, and never shortened. Headings and lists are not added. Line breaks inside a paragraph are kept.
## Visual hierarchy
In callout the panel is the emphasis. In columns no paragraph is emphasised, and the text reads down the first column before the second.
## Responsive behavior
Columns apply from a portfolio width of about 770 pixels and callout fills the reading width. Below tablet width all three are one column.
## Accessibility
The callout is a visual panel with no role of its own, so a screen reader reads it as ordinary paragraphs. Contrast is 4.5:1 on the soft background.
## Design contract
The text layouts use theme tokens only, including the soft background of the callout. Allowed overrides: density, background.
## Failure conditions
A text choice fails when the variant id is not in the menu, an override is not allowed for it, or the text is empty.
## Fallback behavior
Use text.prose. A text section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"text","variantId":"text.callout","overrides":{"background":"tint"}}
```
