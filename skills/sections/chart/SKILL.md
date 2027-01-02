---
name: section.chart
description: "Chooses how a chart and its key numbers are laid out: numbers above the chart, numbers beside it, or numbers in an open strip."
---
# Chart
## Purpose
This section shows a chart with the key numbers beside it. The layout decides how prominent the numbers are next to the chart.
## When to use
A portfolio with a chart section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.points, each with a label and a number. Optional: up to six key numbers, the chart type, a unit and a source line.
## Variant selection
Pick side when there are two to four key numbers with notes. Pick strip when the numbers are short and few words are needed. With no key numbers all layouts show only the chart. When unsure, pick stacked.
## Content rules
Numbers, labels, units and the source line are shown as entered. Nothing is computed, rounded, compared or trended. The chart type is the person's choice.
## Visual hierarchy
In strip the numbers are the headline and the chart supports them. In side and stacked the chart and numbers are equal.
## Responsive behavior
Side applies from a portfolio width of about 900 pixels. Below it, all layouts put the numbers above the chart.
## Accessibility
The chart has a text alternative listing every point. Key numbers are a description list in side and strip. Numbers keep 4.5:1 contrast.
## Design contract
The chart layouts use theme tokens only, and the chart uses the accent colour. Allowed overrides: density, background.
## Failure conditions
A chart choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no data points.
## Fallback behavior
Use chart.stacked. A chart section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"chart","variantId":"chart.strip","overrides":{"density":"balanced"}}
```
