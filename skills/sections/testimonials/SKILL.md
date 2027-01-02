---
name: section.testimonials
description: "Chooses how quotes from other people are laid out: a card grid, a single stacked column, or one large lead quote over a grid."
---
# Testimonials
## Purpose
This section shows what other people have said about the person. The layout decides how much room the quotes get and whether one leads.
## When to use
A portfolio with a testimonials section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a quote, an author, and optionally the author's role.
## Variant selection
Pick stacked for up to three quotes. Pick lead for three or more when the person has put their best first. Pick grid for several similar ones. Lead uses the first quote and never chooses one itself. When unsure, pick grid.
## Content rules
Quotes are shown word for word, with the author and role as entered, and are never shortened, merged or reworded. No names, ratings or stars are added.
## Visual hierarchy
The quote is the content and the author line is secondary. In lead the first quote is the largest text in the section.
## Responsive behavior
The grid is two columns from a portfolio width of about 770 pixels. The stacked quotes and the cards under the lead quote adapt to the width.
## Accessibility
Each quote is a blockquote with its author in a footer. Quotation marks are added as text so a screen reader can read them.
## Design contract
The testimonial layouts use theme tokens only. Allowed overrides: density, background.
## Failure conditions
A testimonials choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no quotes.
## Fallback behavior
Use testimonials.grid. A testimonials section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"testimonials","variantId":"testimonials.lead","overrides":{"density":"spacious"}}
```
