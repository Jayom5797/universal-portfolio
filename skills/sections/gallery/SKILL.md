---
name: section.gallery
description: "Chooses how a gallery is laid out: an even grid, a masonry of natural proportions, or one large lead image over a grid."
---
# Gallery
## Purpose
The gallery shows the person's pictures. The layout decides whether they are cropped evenly, kept as they are, or led by the first one.
## When to use
A portfolio with a gallery section, when the person asks for a different look or the design of the page is regenerated.
## Inputs
Required: data.items, each with an image and an optional caption. Optional: data.columns, two or three.
## Variant selection
Pick masonry when images differ a lot in shape and cropping would hide detail. Pick lead for three or more images. Pick grid for a uniform set. Lead uses the first image in the person's order and never chooses a best one. When unsure, pick grid.
## Content rules
Captions are shown under their images as written. The grid crops to 4:3 and the lead crops its first image to 16:9; masonry crops nothing. Images are never reordered.
## Visual hierarchy
Images lead and captions are secondary. In lead the first image is the largest thing in the section.
## Responsive behavior
All layouts are one column on a narrow page, two columns from a portfolio width of roughly 600 to 670 pixels, and three from about 1024 when the person chose three columns.
## Accessibility
A caption is the image's text alternative. An image with no caption has an empty alternative, so a screen reader skips it. Captions are in figcaption elements.
## Design contract
The gallery layouts use theme tokens only. Allowed overrides: density, background, and cardSize for the grid. The column count is the person's own setting.
## Failure conditions
A gallery choice fails when the variant id is not in the menu, an override is not allowed for it, or there are no images.
## Fallback behavior
Use gallery.grid. A gallery section with no chosen layout keeps its current look, and an unknown layout id is ignored.
## Expected output
```json
{"section":"gallery","variantId":"gallery.masonry","overrides":{"density":"balanced"}}
```
