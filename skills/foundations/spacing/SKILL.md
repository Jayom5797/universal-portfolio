---
name: foundation.spacing
description: "The scale that turns a section's spacing option into vertical padding, equal to the stylesheet."
---
# Spacing
## Purpose
Spacing is one scale applied to every section. Compact, regular and roomy multiply the theme's section padding.
## When to use
When a direction sets density, and when spacing is checked against the stylesheet.
## Rules
- A section uses exactly one of compact, regular or roomy, never a free number.
- The scale in config.json equals the [data-space] rules in globals.css; a test compares them.
## Failure conditions
The configured scale and the stylesheet disagree.
## Fallback behavior
Use regular spacing.
