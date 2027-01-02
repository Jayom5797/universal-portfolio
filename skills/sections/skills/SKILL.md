---
name: section.skills
description: "Chooses how skill groups are laid out: groups in a grid, one row per group, or one card per group."
---
# Skills
## Purpose
The skills section lists what the person can do, in the groups they chose. The layout decides how the groups are arranged.
## When to use
A portfolio with a skills section, when the person asks for a different arrangement or the design of the page is regenerated.
## Inputs
Required: data.groups, each with an optional name and a list of skills.
## Variant selection
Pick rows when most groups have a name and there are three or more. Pick cards for up to six groups. A group with no name fits groups or cards better than rows. When unsure, pick groups.
## Content rules
Show only the skills the person listed, in their order. Skills are tags, never bars, scores, percentages or levels. A group with no name is shown without a heading.
## Visual hierarchy
The group name is a small label and the skills are the content. In cards the card is the unit; in rows the name column aligns all groups.
## Responsive behavior
Rows put the name beside the skills from a portfolio width of about 640 pixels and stack them below it. Groups and cards fill as many columns as fit.
## Accessibility
Every group name is an h3 under the section heading. Skills are plain text in tags, not links or controls, so there is nothing to tab to.
## Design contract
The skill layouts draw with theme tokens only. Allowed overrides: density, background, and cardSize for cards. Card size sets the smallest card width.
## Failure conditions
A skills choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no skill groups.
## Fallback behavior
Use skills.groups. A skills section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"skills","variantId":"skills.rows","overrides":{"density":"compact"}}
```
