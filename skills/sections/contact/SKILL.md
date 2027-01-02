---
name: section.contact
description: "Chooses how the closing contact section of a portfolio is laid out: a minimal call to action, a split with details, or a full-width banner."
---
# Contact
## Purpose
The contact section closes the page and tells a visitor how to reach the person. The layout decides how prominent that invitation is and how much detail sits beside it.
## When to use
A portfolio with a contact section, when the person asks for a different ending or the design of the page is regenerated.
## Inputs
Optional: data.message, data.showEmail (whether the email may be shown), profile.email, profile.links, profile.location. None is required, and nothing is added that the person did not enter.
## Variant selection
The email is shown only when showEmail is on. Pick minimal-cta when there is only a message or only one link. Pick split for three or more ways to reach the person. Pick banner only with a message of one or two sentences. When unsure, pick minimal-cta.
## Content rules
There is no form and no message box; a visitor reaches the person by email or by a profile link. Location appears only in split, and only when the profile holds one. A link without an address is left out. Long messages and addresses wrap and are never cut.
## Visual hierarchy
The message comes first. In split the details card sits beside it. In banner the message is the largest text and the email is the main action, with links beside it as outlined buttons.
## Responsive behavior
Split becomes one column when the portfolio is narrower than about 770 pixels, message above details. Banner and minimal-cta keep one column at every width, and their buttons wrap onto new lines. The layouts follow the portfolio's own width, so the editor's phone preview matches a phone.
## Accessibility
The details in split form a list with a name, and each address is a link with its label. Buttons show a visible focus outline. Banner text and buttons are drawn from the accent and its paired text colour, which the theme guarantees at 4.5:1.
## Design contract
Every colour comes from the page theme tokens. The banner draws its own background from the accent, so it takes no background override, and a button style other than solid would lose contrast there. Alignment is decided by the variant.
## Failure conditions
The variant id is not in the menu, an override is not allowed for it, or the section has no message, no email shown and no links. An empty contact section shows no buttons.
## Fallback behavior
Use contact.minimal-cta. A contact section with no chosen layout keeps its current look unchanged, and an unknown layout id is ignored.
## Expected output
```json
{"section":"contact","variantId":"contact.split","overrides":{"buttonShape":"pill"}}
```
