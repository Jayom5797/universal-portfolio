---
name: quality.pinned-layouts
description: "Checks that a design plan never replaces a layout the person chose by hand."
---
# Pinned layouts
## Purpose
A person's own layout choice outranks any recommendation. This skill compares a document before and after a plan.
## When to use
After every portfolio-wide design plan.
## Rules
- A layout without the automatic mark counts as chosen by the person and is kept.
- Only an explicit request in the person's words may replace it.
## Failure conditions
A plan changed or removed a manually chosen layout.
## Fallback behavior
Restore the layout and report the finding.
