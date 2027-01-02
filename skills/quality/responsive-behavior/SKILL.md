---
name: quality.responsive-behavior
description: "Checks that layout rules use container queries at known breakpoints, with a documented browser matrix."
---
# Responsive behavior
## Purpose
A layout that works only on one width is a broken layout. This skill checks the rules and documents the browser check.
## When to use
When a layout or stylesheet rule is added.
## Rules
- Layout rules use container queries so the editor preview matches a phone.
- Breakpoints come from the grid foundation's list.
## Failure conditions
A layout rule uses a viewport media query or an unlisted breakpoint.
## Fallback behavior
Use the default layout.
