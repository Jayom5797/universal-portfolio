---
name: quality.typography-consistency
description: "Checks the number of font families and the size range of headings."
---
# Typography consistency
## Purpose
Type feels consistent when a page uses few families and sensible sizes. This skill counts them.
## When to use
When a direction or theme is applied.
## Rules
- The heading font is one of the four loaded fonts.
- The h1 and h2 sizes lie inside the range of the typography foundation.
## Failure conditions
A token sets a size outside the range or names an unknown font.
## Fallback behavior
Use the theme's own type.
