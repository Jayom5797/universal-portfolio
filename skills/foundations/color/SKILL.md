---
name: foundation.color
description: "Contrast minimums and the limit on strong colour bands, enforced by code."
---
# Color
## Purpose
Colour comes only from the theme and accent. This skill sets how readable it must be and how often a strong band may appear.
## When to use
When a theme, accent or direction is combined, and when sections are given backgrounds.
## Rules
- Text keeps 4.5:1 contrast on its background, and icons and borders that carry meaning keep 3:1.
- A page has at most two strong bands (accent or contrast), never next to each other.
## Failure conditions
A combination of theme, mode and accent falls below the contrast minimum.
## Fallback behavior
Keep the person's theme and accent, and replace a strong band with a soft tint.
