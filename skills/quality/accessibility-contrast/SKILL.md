---
name: quality.accessibility-contrast
description: "Checks text and icon contrast of a theme, accent and direction, with a documented keyboard check."
---
# Accessibility and contrast
## Purpose
Readable text is a requirement, not a preference. This skill measures contrast for the colours a page really uses.
## When to use
When a theme, mode, accent or direction changes.
## Rules
- Body text meets 4.5:1 on its background in every theme, mode and accent.
- Focus outlines stay visible on every link and button.
## Failure conditions
A colour pair falls below the minimum.
## Fallback behavior
Keep the person's current theme and report the finding.
