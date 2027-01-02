---
name: section.repos
description: "Chooses how GitHub repositories are laid out: a card grid, rows with details, or groups by language."
---
# Repositories
## Purpose
This section shows the person's public repositories. The layout decides whether they read as cards, as rows, or grouped by language.
## When to use
A portfolio with a repositories section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with a name, and optionally a description, a language, a star count and a link. The import note uses data.username and data.importedAt.
## Variant selection
Pick by-language when there are six or more repositories in at least two languages. Pick list when descriptions are long. Repositories without a language sit together under Other. Order inside a group is the person's order. When unsure, pick grid.
## Content rules
Names, descriptions, languages and star counts come from the import and are shown as they are. Stars are never rounded, summed or used to rank. The import note stays in every layout.
## Visual hierarchy
The repository name leads in the accent colour and monospace, the description follows, and language and stars are last.
## Responsive behavior
The grid fills as many columns as fit the card size. Rows and language groups are one column, and the language and stars drop under the text on a very narrow page.
## Accessibility
Each repository is a link named by the repository, with the star icon hidden from screen readers. Each language group has an h3.
## Design contract
The repository layouts use theme tokens only. Allowed overrides: density, background, and cardSize for the grid.
## Failure conditions
A repositories choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no repositories.
## Fallback behavior
Use repos.grid. A repositories section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"repos","variantId":"repos.by-language","overrides":{"density":"balanced"}}
```
