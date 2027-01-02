---
name: quality.layout-compatibility
description: "Checks that each chosen layout exists, suits its content and is allowed by the direction."
---
# Layout compatibility
## Purpose
A layout must exist for its section and have enough content to look right. This skill runs that check on every section.
## When to use
After layouts are chosen, by a person or by a plan.
## Rules
- A layout id must be registered for its section type.
- A layout whose content needs are not met (for example a table with three rows) is reported.
## Failure conditions
A layout id is unknown, belongs to another section, or the content cannot fill it.
## Fallback behavior
Use the section's default layout.
