---
name: quality.content-overflow
description: "Checks a portfolio's text for words and lists that could break a layout, with a documented edge-content run."
---
# Content overflow
## Purpose
Real content is uneven. This skill warns about content that is likely to stress a layout.
## When to use
When a plan is made and when a page is reviewed.
## Rules
- A heading or label with a word over 30 characters is reported.
- A list with more entries than its section allows is reported.
## Failure conditions
Content is too long or too full for a layout to hold.
## Fallback behavior
Keep the content and report the finding.
