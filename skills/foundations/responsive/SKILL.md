---
name: foundation.responsive
description: "The widths every design must work at, and the rule that nothing scrolls sideways."
---
# Responsive
## Purpose
A design is correct at phone, tablet and desktop widths. Layout rules use container queries so the editor's phone preview matches a phone.
## When to use
When any layout, direction or motion is added, and before a page is published.
## Rules
- Every layout works at 375, 768 and 1440 pixels with no horizontal scrolling.
- Layout rules use container queries, never viewport media queries.
## Failure conditions
A layout overflows sideways at one of the listed widths.
## Fallback behavior
Use the default layout of the section.
