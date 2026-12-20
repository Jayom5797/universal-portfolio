# Design references and portfolio samples

Saved on 20 Dec 2026 at the owner's request. These sites are the sample targets for the portfolio templates we will build, and a source of patterns for the Prism app shell. The screenshots in `img/` are third-party pages kept for private reference only. Do not publish them. Rebuild patterns in our own code, with our own copy and assets (antislop R-30: inspiration, not a clone).

Each entry lists what was seen, what to take, and which Prism piece it feeds. "Sample" means a portfolio we will build with Prism Builder to prove a template.

| Site | Screenshot | Take it for | Sample portfolio |
|---|---|---|---|
| [Tigran Azatyan](https://tigranz.com/) | `img/tigranz.png` | Hero and creative sections | Motion designer portfolio |
| [Dialedweb](https://www.dialedweb.com/) | `img/dialedweb.png` | Nav bar, middle sections, footer | Studio or agency portfolio |
| [VandsLAB](https://vandslab.com/) | `img/vandslab.png` | Type-led hero, nav, footer band | Studio or agency portfolio |
| [Better Stack](https://betterstack.com/) | `img/betterstack.png` | Page grid, product frame, logo row | Developer or product portfolio |
| [Supahero](https://supahero.io/) | `img/supahero.png` | A library of hero sections to pick from | Hero picker for any template |

## Tigran Azatyan: motion designer

Seen: a near-black page with a small mark top left and three text links top right (work, about, contact). The hero is one oversized animated wordmark built from mixed 3D letters: glossy red, purple block, yellow pixel bars, a pink face, a lime ribbon. Under it a full-width ticker strip repeats the name and the city with star separators. Then a large video area with a loader, then `work` and `about` as huge lowercase section headings on hairline-divided bands. The page content is: five client project links, a short first-person bio, a note that logos belong to their owners.

Take:
- Hero where the headline is the art: one wordmark made of different letterforms. For Prism: a **Wordmark hero** block where each letter can be a different style or image.
- Ticker strip with star separators (name, place, role). For Prism: a **Ticker** block.
- Hairline bands with one huge lowercase heading each. Good as the **Section header** style.
- Video reel slot with a loading state. Prism has no video facet yet, so it is a future facet.

## Dialedweb: web and motion studio

Seen: a floating pill-shaped nav on near-black: two 3D glass logo tiles on the left, three centered links (Home, About, Works), a "Get in touch" button with an arrow in a white circle on the right. The hero is a two-line centered headline and a pill "Book a call" button with a sliding knob. Below it a **bento row**: small project cards, one large square image card, and one tile that holds a "See all work" button. Next a small pill label ("Our Services") above a heading and the same button. A services diagram follows: four labeled paper tiles (Brand, Web, Motion, Marketing) with lines running down to one "Your Business" pill. Then a testimonials wall (ten quotes with name, role and company), a row of key indicators, and a closing block with a large two-line call to action and a "Book a call" button. A cookie card sits bottom right.

Take:
- Floating pill nav with logo left, links centered, one action button right. For Prism: the **site header** for published portfolios.
- Bento project row with a "See all" tile. For Prism: a **Work grid** block variant.
- Pill label above a section heading. Use only when the label adds information (R-09).
- Services-to-business diagram. We already have the flat diagram component (`StructureDiagram`); this is the same idea.
- Closing call-to-action block with one big sentence and one button. For Prism: the **footer CTA** block.
- Do not copy: testimonials and indicator numbers. We show only real ones (R-17, R-18).

## VandsLAB: product studio

Seen: a light grey page. Top bar: a heavy wide wordmark left, five uppercase links, a language switch (EN / HU) right. The hero is a huge condensed uppercase headline split across three lines with inline shapes between the words: a lime square with an asterisk, a black four-petal shape, a black arrow in a round badge. Small grey uppercase captions sit around the headline and name the services. A lime pill button ("Work with us") sits to the right. Further down: a service list, a projects section with a count, and a lime band at the bottom of the page.

Take:
- Type-led hero with shapes sitting inline between words, and small captions around it. For Prism: a **Poster hero** block.
- One acid accent color against grey and black. A candidate for a portfolio **theme**.
- Language switch in the nav. Not needed yet.
- Lime footer band as the last block. Pairs with the Dialedweb footer CTA.

## Better Stack: developer platform

Seen: a dark page with 1px hairline frames around every section, like a ruled grid. Nav: small logo, five links with menus, "Sign in" and an indigo "Sign up" button. The hero is a large light-weight headline with a thin glowing arc behind it, one line of supporting text, and a filled button next to an outlined one. Then a "relied on by" row of customer logos set in a ruled box. Sections follow a fixed pattern: heading, one line, a tab bar in a rounded frame, a large product screenshot in a frame, then three short columns with icons. After that: cards that mix text with a small product window (a terminal, a chat), then a comparison chart.

Take:
- Ruled grid frame around sections. For Prism: a **Ruled** section style.
- Tab bar above a framed product shot. For Prism: a **Showcase tabs** block for projects with several views.
- Three short columns under a framed shot. A plain **Facts row**.
- Cards that hold a small window (terminal, chat). Useful for a developer portfolio.
- Do not copy: customer logos and the comparison chart numbers (R-17, R-36).

## Supahero: hero section library

Seen: a gallery of about ten hero sections as cards. Examples: a 3D motion studio with a big "3D. Motion. Web." headline and a photo strip; a dark observability product with a glowing arc; a car-charging assistant with a pill-shaped mascot; an F1 driver portrait with a lime store button; a code editor on a pale grid; "TIMELESS CRAFT" in monospace over a wireframe camera; a dark analytics product with a purple glow; a French studio with a green 3D toggle and a serif headline; a cinema studio with a strip of film stills; a health company on a lavender field with a serif-sans headline.

Take: use it as a picker. Each hero kind below is a block variant we can build and let people choose.
- **Type-only**: very large headline, nothing else (3D. Motion. Web.).
- **Object hero**: one 3D or rendered object next to a serif headline (Treize grammes).
- **Wireframe hero**: line drawing behind a monospace headline (Timeless Craft).
- **Film strip hero**: a row of stills under a bold title (DGC).
- **Glow hero**: dark field with one glowing arc or aurora (Better Stack, Wope).
- **Pale grid hero**: product UI on a faint grid (Zed).

## Build order for the sample portfolios

1. Motion designer sample from Tigran: needs Wordmark hero, Ticker, Section header, Work grid.
2. Studio sample from Dialedweb and VandsLAB: needs Pill nav, Poster hero, Bento work grid, Footer CTA.
3. Developer sample from Better Stack: needs Ruled style, Showcase tabs, Facts row.
4. Hero picker from Supahero: six hero variants listed above, built last, once the blocks above exist.

Each new block follows `docs/DESIGN.md` (block registry: one definition plus one renderer) and the antislop rules. The samples use fictional demo people and are labeled as demos.
