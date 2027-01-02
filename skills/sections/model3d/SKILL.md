---
name: section.model3d
description: "Chooses how a 3D model section is laid out: viewer with a side column, viewer with details below, or viewer with a strip of specifications."
---
# 3D model
## Purpose
This section presents an interactive 3D model with the facts about it. The layout decides how large the viewer is and where the facts sit.
## When to use
A portfolio with a 3D model section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Optional: data.model (a .glb or .stl file), data.caption, and up to twelve specifications, each a label and a value.
## Variant selection
Pick strip for four or more short specifications. Pick stacked when the model is the whole point and the caption is long. Pick side for a brief caption. When there is no model yet, every layout shows the same upload notice. When unsure, pick side.
## Content rules
Captions and specifications are shown as entered. Numbers, units and materials are never added or converted. The file name is kept under the details.
## Visual hierarchy
The model comes first in every layout except strip, where the caption introduces it. Specifications are secondary.
## Responsive behavior
Side and the lower columns of stacked apply from a portfolio width of about 770 pixels. The strip tiles wrap by available width. The viewer keeps its 16:10 shape.
## Accessibility
The viewer is labelled as an interactive 3D model and has a reset-view button. Specifications are a description list.
## Design contract
The model layouts use theme tokens only. Allowed overrides: density, background. The model colour and rotation are the person's own settings and are not overrides.
## Failure conditions
A 3d model choice fails when the variant id is not in the menu, an override is not allowed for it.
## Fallback behavior
Use model3d.side. A 3d model section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"model3d","variantId":"model3d.strip","overrides":{"density":"spacious"}}
```
