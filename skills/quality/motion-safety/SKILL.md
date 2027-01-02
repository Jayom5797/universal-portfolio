---
name: quality.motion-safety
description: "Checks the motion presets in the stylesheet: reduced-motion guard, nothing infinite, one-shot entrances."
---
# Motion safety
## Purpose
Motion must never trap or harm a visitor. This skill scans the motion presets in the stylesheet for unsafe animation.
## When to use
When a motion preset or keyframe is added.
## Rules
- Every entrance animation sits inside a prefers-reduced-motion: no-preference block.
- No animation repeats forever.
## Failure conditions
An animation runs for people who asked for reduced motion, or loops.
## Fallback behavior
Use the still preset.
