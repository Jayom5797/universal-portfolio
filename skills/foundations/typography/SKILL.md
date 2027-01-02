---
name: foundation.typography
description: "The fonts a design may use, and the size ranges of headings, enforced by code."
---
# Typography
## Purpose
Typography is the one font system of the page. The theme sets the fonts and a design direction may swap the heading font among the four the app loads.
## When to use
Whenever a direction is applied or a page is reviewed for type consistency.
## Rules
- Only the four loaded fonts (sans, serif, display, mono) are used, and a page shows at most three families at once.
- Heading sizes stay within the range in config.json, so a direction cannot make a heading unreadably small or huge.
## Failure conditions
A direction names a font the app does not load, or a token puts a heading outside the size range.
## Fallback behavior
Use the theme's own heading font and size.
