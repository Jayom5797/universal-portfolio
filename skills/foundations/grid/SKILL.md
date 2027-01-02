---
name: foundation.grid
description: "Card widths, column limits and the container breakpoints the layouts use."
---
# Grid
## Purpose
The grid decides how many cards fit a row and at which widths a layout changes. Layouts follow the width of the portfolio, not the window.
## When to use
When a card size is chosen and when responsive rules are checked.
## Rules
- Card size maps to a minimum card width, so the number of columns follows the available width.
- Layouts change only at the container breakpoints in config.json.
## Failure conditions
A stylesheet rule changes a layout at a width that is not a listed breakpoint.
## Fallback behavior
Use the medium card width.
