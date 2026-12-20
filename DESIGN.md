# Prism · Design direction and UI plan

Direction for the Prism app shell (landing, header, sign-in and sign-up, loaders). Portfolio themes (Minimal, Editorial, Technical, Showcase) belong to the user and are out of scope. Technical design: `docs/DESIGN.md`. Naming: `docs/BRAND.md`.

Status: built from the owner's references. Light theme only, there is no dark mode and no toggle. Edit anything that does not feel like Prism.

## Reading the references (what is taken, what is not)

| Reference | Taken as a technique | Not taken |
|---|---|---|
| Hands reaching in grayscale, halftone dot hands | Light as the subject, halftone dot rendering, a calm centered hero, large type | The hands. They have no link to Prism, so they would be decoration (R-22) |
| Glowing crystal between two halftone hands, "qintara" | One luminous object at the center of the hero | The layout and wording of that site (R-30) |
| "ThePortals" glowing icon with a particle beam, serif with one italic word | A beam of particles leaving a lit object, serif display type with one italic word | The dark page |
| "OnlyPipe" sign-up, purple gradient panel with grain and a numbered step list | The split auth layout, grain on gradients, steps list with the current step highlighted | The social sign-in buttons. Prism has no Google or GitHub sign-in, so they would be dead controls (R-26) |
| scrolltide.co | Scroll-driven motion, sections that change composition | Its template pricing, counters and claims |
| microkit.co | Microinteractions: press feedback, a spring on the switch, a sliding gradient on the main button | Anything needing new dependencies |
| diagram-design | Flat editorial diagram, no shadows, hairlines, one accent | Mermaid look |
| feralui.dev, bagui.vercel.app, dribbble shot | Could not be read (blocked or empty). The gradients here are original code | n/a |
| freefontdl.com Sogea | Logo face for the wordmark. The font file must be added by the owner (see Typography) | n/a |

## Design Read

Reading this as: a portfolio platform landing for students and working professionals in engineering, research, teaching and design, in a color-field poster style on a blue gradient with grain and one luminous object, dial ENERGY 3 / RHYTHM 3 / MOTION 2.

Dial: ENERGY 3 / RHYTHM 3 / MOTION 2

## Concept

Prism splits one beam into four colors. The page does the same. A lit prism sits at the center of the hero, a beam of white particles enters it, and four bands of halftone dots leave it. The four colors then become the four steps, and the same four hues run through facets, templates and the sign-up panel. Color always means "one more part of the same beam".

## Palette (four pigments, flat or on a grain gradient)

| Token | Value | Text on it | Contrast |
|---|---|---|---|
| Violet `--pig-1` | `#5a3df0` | white | 7.5:1 |
| Blue `--pig-2` | `#2a62f0` | white | 5:1 |
| Teal `--pig-3` | `#19d3c0` | ink | 10:1 |
| Amber `--pig-4` | `#ffb52e` | ink | 11:1 |
| Paper `--background` | `#f6f3ee` | ink | 16:1 |
| Ink `--ink` | `#0d0d14` | white | 18:1 |
| Navy (gradient base) | `#151833` | white | 17:1 |

Core palette: paper, ink, and the four pigments as one system (R-29: the system is the product concept, stated in one line).

## Gradients and grain

- `public/art/aurora.svg`: the owner's supplied gradient (a thick blue line on deep navy, blurred, with film grain). It was regenerated from the same centerline and the same pale-to-deep-blue colour ramp, with the embedded grain bitmap replaced by an SVG noise filter. Used on the hero stage and the Winter Wrap band. The top of the image is pale blue and the bottom is deep blue, so art goes at the top and white text at the bottom, where it holds 6:1 or better.
- `public/art/grain.svg`: a noise tile laid over the flat pigment step panels with `soft-light`.
- Step panels: pigment gradient plus grain.
- Primary action button: a four-pigment gradient that slides on hover. Text is ink and holds 6:1 or better on every stop.
## Typography

- Headings: Fraunces, with one italic word per hero or section title. A serif gives portfolios the feel of a printed catalogue, and the references pair serif display type with a calm sans.
- Body and UI: Inter, for legibility in dense editor panels.
- Mono: JetBrains Mono, only for file types (GLB, STL, PDF, CSV).
- Logo: Sogea, applied to the wordmark through `font-logo`. Put `Sogea.woff2`, `Sogea.woff` or `Sogea.otf` in `public/fonts/` to activate it. Until then the wordmark uses Space Grotesk. The download page lists a personal and commercial license, confirm it before shipping.

## UI plan

### Landing (`/`)

1. Hero, copied in structure from the Tigranz reference: a near-black nav (the P mark left, three lowercase text links right), one large wordmark where every letter is a different material (P is the owner's logo, R an extruded block, I pixel bars, S a ribbon, M a glossy tube), a full-width ticker with star separators, then a black reel area that holds the headline, one paragraph and the two buttons. The letters drift and the ticker scrolls only when motion is allowed. The ticker text is descriptive, no claims.
2. Steps: four full-width pigment panels (Pick, Add, Switch, Publish), gradient plus grain, rising in on scroll.
3. Facets: large serif index, rows flood with a pigment on hover, file-type chips.
4. One document, many looks: the flat diagram from `docs/DESIGN.md` (profile, facets, theme into one document into the builder preview and the public page).
5. Templates: one pigment strip per template, colors rotate.
6. Winter Wrap: the one ink band, a four-band bar on top, grain.
7. Footer: one line of real facts.

### Sign in and sign up (`/signin`, `/signup`)

Kept simple, after the owner's "Fey" login reference: one centered column on paper, the Prism mark, a serif heading, one line of text, the form, and the switch link underneath. A round close button top left goes home. A soft brand glow sits behind the form (`.auth-stage`). No side panel, no step list, no social buttons (Prism has no Google or GitHub sign-in, so they would be dead controls). The form logic is unchanged.
### Loaders

Every spinner and every "Loading" text is a Prism orb: a four-pigment sphere that spins and breathes, with a label for screen readers.

### Not changed

Editor, dashboard and portfolio renderer keep their layouts. They pick up the new tokens, the orb loader and the gradient button.

## Techniques and their limits (R-37 record)

The owner asked for gradients, grain, glow, orbs and dot patterns, which antislop names as slop patterns. They are kept with a job and a cap each:

| Technique | Job | Cap |
|---|---|---|
| Gradient + grain | Hero field, step panels, sign-in glow, main button, Winter Wrap band | Those five places. Never on body text, never on the page background |
| Glow | The lit prism in the hero | That one object |
| Dot pattern | Draws the light splitting, so it is the illustration, not a background | Hero only |
| Orb | Loading states | Loading only |

## Shape, depth, motion

- Radius: 6px to 10px on controls, 28px on the hero stage only. No pills.
- Depth: none, except the glow around the hero prism.
- Motion (MOTION 2), all behind `prefers-reduced-motion: no-preference`: beam particles drift, spectrum bands pulse, step panels rise on scroll, button gradient slides, switch thumb springs, orb spins.
- Focus: 2px outline in the current text color, 3px offset.

## Content rules

- No statistics, testimonials, logos or trust claims. Examples use fictional demo people and say so.
- No em dashes. Specific CTAs ("Build your Prism").
- Every nav item points to a section or page that exists.

## Saved references

Five sites are saved as portfolio samples to build later, with notes on what to take from each: see docs/references/README.md.
