---
name: section.projects
description: "Chooses how a portfolio's projects are laid out: a card grid, one featured project, or alternating image and text rows."
---
# Projects
## Purpose
The projects section shows the work a person wants to be judged on. The layout decides how much room each project gets and whether one of them leads.
## When to use
A portfolio with a projects section, when the person asks for a different arrangement of their work or the design of the page is regenerated.
## Inputs
Required: data.items, the person's projects. Each project may hold a title, summary, role, methods, outcome, image, live link and source link. Any of them may be missing.
## Variant selection
Featured leads with the first project in the person's own order. It never picks, ranks or reorders, so choose it only when the person lists their main work first. Pick card-grid for eight or more projects, or when most have no image. Pick alternating for two to six projects that have images and a paragraph each. When unsure, pick card-grid.
## Content rules
Each project shows only what it holds. A missing image leaves the card without one (alternating rows get an accent rule instead). A missing link removes its button. Long titles and summaries wrap in full and are never cut. Projects are never numbered, scored or labelled as best.
## Visual hierarchy
Title first, then role, summary, outcome and methods, with the buttons last. In featured, the first project's title is the largest text in the section and its live link is the only primary button.
## Responsive behavior
Card-grid fills as many columns as fit the card size. Featured and alternating become a single column when the portfolio is narrower than about 830 pixels, image above text. The layouts follow the width of the portfolio, so the editor's phone preview matches a phone.
## Accessibility
Each project is an article headed by an h3. Images are decorative because the title names the project. Each link button carries the project's title in its accessible name, so several "View live" buttons can be told apart. Focus outlines are visible and text keeps 4.5:1 contrast.
## Design contract
Every colour, font and radius comes from the page theme tokens, so all themes, accents and both modes work. A variant may take the overrides it lists. Card size changes the smallest card width in the grid and in featured's smaller cards.
## Failure conditions
The variant id is not in the menu, an override is not allowed for it, or the section has no projects. An empty section shows the same short notice in every layout.
## Fallback behavior
Use projects.card-grid. A projects section with no chosen layout keeps its current look unchanged, and an unknown layout id is ignored.
## Expected output
```json
{"section":"projects","variantId":"projects.featured","overrides":{"density":"balanced"}}
```
