---
name: section.hero
description: "Chooses how the first section of a portfolio presents the person's name, headline, bio and links."
---
# Hero
## Purpose
The hero is the first thing a visitor sees. It says who the person is at a glance and offers two or three ways to reach them.
## When to use
Every portfolio has one hero, always first. Choose a layout when the person asks for a different opening, or when the design of the page is regenerated.
## Inputs
Required: profile.name. Optional: headline, bio, location, links, email, photo (profile.avatar), and the hero's own button (data.ctaLabel and data.ctaUrl).
## Variant selection
Pick split when the bio is longer than two sentences or the headline is long. Pick centered when there is no bio, or the person has one strong link. Pick statement when the name is short, the headline is clear, and there is a bio and links to place in two columns. When unsure, pick split.
## Content rules
Show only what the profile holds. A missing headline, bio, location or photo is left out. Long names and headlines wrap and are never cut. The button label is the person's own wording.
## Visual hierarchy
Name first, headline second, bio third, buttons last. At most one primary button; profile links are secondary.
## Responsive behavior
Split and statement become one column below tablet width with the name first, and centered stays centred. Nothing scrolls sideways, and a 100-character headline still fits.
## Accessibility
The name is the page's only h1. A photo is described by the person's name, except the small centred one. Buttons show a visible focus outline and keep 4.5:1 text contrast.
## Design contract
Colours, type, radius and width come from the page theme and are never overridden here. Allowed overrides: density, background, buttonStyle, buttonShape. The layout decides alignment, so alignment is not an override.
## Failure conditions
A hero choice fails when the variant id is not in the menu, an override is not allowed for it, or the name is empty.
## Fallback behavior
Use hero.split. A hero section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"hero","variantId":"hero.statement","overrides":{"density":"balanced"}}
```
