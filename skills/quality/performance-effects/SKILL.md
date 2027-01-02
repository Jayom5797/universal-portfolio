---
name: quality.performance-effects
description: "Checks that effects animate only cheap properties and use no permanent hints."
---
# Performance effects
## Purpose
A page stays smooth when effects are cheap. This skill scans for properties that force layout.
## When to use
When an effect is added to the stylesheet.
## Rules
- Motion-preset keyframes change opacity or transform only, and transitions use colour, background, transform, box-shadow or filter properties.
- The stylesheet never sets will-change permanently.
## Failure conditions
An effect animates width, height, margin or another layout property.
## Fallback behavior
Remove the effect.
