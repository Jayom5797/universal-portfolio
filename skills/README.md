# Skills

Skills are small, validated instruction packs for the AI that helps design a portfolio. The idea is **progressive disclosure**: a request loads only the skills it needs (the main skill, one section's skill, the shared rules that skill depends on, and a menu of that section's variants). The full catalog is never placed in a request.

Every section type has a skill with three real layouts (20 section skills, 60 layouts). The layouts are drawn by the portfolio renderer from `design.variant` (below). They are chosen by hand in the editor's Design panel (Layout), by Regenerate design, and by the chat's `set_layout` operation (see "In use" below).

| Section | Layouts (the first is the default) |
|---|---|
| hero | split, centered, statement |
| about | prose, aside, lead |
| text | prose, columns, callout |
| skills | groups, rows, cards |
| projects | card-grid, featured, alternating |
| caseStudy (`case-study`) | split, narrative, columns |
| experience | timeline, rows, cards |
| education | list, cards, timeline |
| achievements | cards, list, grouped |
| repos | grid, list, by-language |
| equipment | grid, list, table |
| model3d | side, stacked, strip |
| gallery | grid, masonry, lead |
| document | viewer, card, split |
| chart | stacked, side, strip |
| publications | list, by-year, cards |
| resources | grid, list, by-audience |
| testimonials | grid, stacked, lead |
| links | grid, list, buttons |
| contact | minimal-cta, split, banner |

Variant ids are `<folder>.<layout>` (`experience.rows`). The code is in `src/components/portfolio/variants*.tsx`: hero, text, lists, media, and projects and contact in `variants.tsx`.

## Where things are

```
skills/                       the content (this folder)
  manifest.json               what skills may refer to: section types, professions, design directions, supported renderers
  baseline.json               measured size of today's AI instructions, for later comparison (estimates)
  catalog.json, INDEX.md      generated, compact; for people and tools
  sections/<name>/            one folder per section type
  design-directions/<name>/   15 directions: SKILL.md, metadata.json, config.json (tokens, rhythm, image, motion, layouts)
  professions/<name>/         15 professions: sections, priorities, layouts, directions, contact button words
  foundations/<name>/         10 rules enforced by code (type, colour, spacing, hierarchy, grid, responsive, composition, density, rhythm, image treatment)
  motion/<name>/              10 CSS presets, each with matching rules in globals.css
  quality/<name>/             10 quality skills; each claimed check is a named function or a documented manual check
src/lib/skills/               the engine
  main/SKILL.md               the main "design director": orchestration only
  schemas.mjs, assemble.mjs   shared by the build scripts and the app (plain JS, no Node imports)
  design-contract.ts          the page-wide design contract, built from the existing theme tokens
  config.ts                   typed access to the direction, profession, foundation and motion configs
  director.ts, layout-fit.ts  the global design director (pure code) and the content rules for each layout
src/lib/quality/              the quality checks (checks.ts, css.ts) and their registry
  selector, validator, fallback, token-budget   client-safe
  registry, loader, router    server-only
  generated/                  written by the build: client-safe catalog + server-only instructions (committed)
scripts/                      build-skills, validate-skills, benchmark-skills
```

There are 80 skills: 20 section, 15 direction, 15 profession, 10 foundation, 10 motion and 10 quality. Foundation and motion skills are enforced by code and their text is never sent to a model.

## A skill

```
sections/hero/
  SKILL.md          front matter (name = the id, description = metadata description), then `## ` sections
  metadata.json     id, name, category, version, description, appliesTo, inputs, dependencies, fallbackVariant
  variants/*.json   predesigned layouts; each points at a supported renderer and its setting
  examples/*.json   real decisions, checked against the variants
```

- **id** is `<category>.<folder>` (for example `section.hero`). **Variant ids** are `<folder>.<file name>` (`hero.split`). Both are stable: renaming one is a breaking change.
- Section skills have these sections in `SKILL.md`: Purpose, When to use, Inputs, Variant selection, Content rules, Visual hierarchy, Responsive behavior, Accessibility, Design contract, Failure conditions, Fallback behavior, Expected output. Other skills have: Purpose, When to use, Rules, Failure conditions, Fallback behavior.
- A request sends only the model-facing sections (`MODEL_SECTIONS` in `src/lib/skills/assemble.mjs`): for a section skill, Variant selection and Fallback behavior. When to use, the content a variant needs (`requires`) and the overrides it allows come from the variant menu, and the reply format from the main skill. The other sections are for people and for the build's checks.
- `examples/example.json` is a decision the validator must accept. `examples/sample-*.json` is a fictional section (`{section, title, data, profile?}`) that the tests render and check against the block's real schema.
- Shared rules go in a `quality/` or `foundations/` skill and are listed in `dependencies`. The build fails if the same instruction line appears in two skills or the main skill.
- Size limits (`LIMITS` in `src/lib/skills/schemas.mjs`) fail the build when exceeded.

## Variants are real

A variant is not a description. Its `renderer` names a component in `skills/manifest.json` and a setting that component already supports. A test checks that the app's real schema accepts every setting a variant uses.

Where the choice is kept depends on the renderer's `storedIn` in the manifest:

| `storedIn` | Sections | How |
|---|---|---|
| `design.variant` | every section | An optional string in the section's design (`blockDesign.variant`), for example `projects.featured`. The variant's `renderer.config` is `{"variant": "<its own id>"}`, and the build checks that. |
| `data` | none now | The hero used to be the only one: its `data.layout` (`split` or `center`) is still read, through the `legacyLayout` of `hero.split` and `hero.centered`. |

Every renderer id must exist in `VARIANT_COMPONENTS` (`src/components/portfolio/variants.tsx`); a test compares the two lists. An id that is missing, malformed, unregistered or meant for another section is ignored when drawing, and the section uses its default layout. The default layout of projects and contact is the markup they had before layouts existed (a golden-file test compares it, byte for byte), and it is drawn without a `data-variant` attribute. "Reset design" in the editor also clears the chosen layout. Regenerating a section's design keeps it. A renderer is added to the manifest in the same change that adds the layout to the component.

## Commands

| Command | What it does |
|---|---|
| `npm run skills:validate` | Checks every skill and the main skill. Writes nothing |
| `npm run skills:build` | Validates, then rewrites the generated files |
| `npm run skills:check` | Fails if a generated file is missing or out of date. Runs before `npm run build`, and a test does the same |
| `npm run skills:bench` | Prints instruction sizes next to `baseline.json` (estimates, not provider usage) |

After editing anything in `skills/` or `src/lib/skills/main/SKILL.md`, run `npm run skills:build` and commit the generated files.

## How the engine chooses

1. `planRoute` decides from the operation and the section type, with no model call: **legacy** (the section has no skill, so it keeps its current look), **deterministic** (a variant was pinned by hand, there is only one, or the default was asked for), or **model** (one call picks a variant from a short menu).
2. For a model plan, `buildInstructions` loads the main skill, the section skill and its shared dependencies (each once), and the menu, and refuses to go over the instruction budget.
3. `decide` validates the reply: only registered ids, only allowed overrides with listed values. Anything else becomes the fallback.

Ids from users or models are matched against the registry and never used as paths.

## Layout precedence

The layout shown is decided in this order: **`design.variant`, then the existing `data.layout` (hero only), then the section's default**. `resolveVariantId` in `src/lib/skills/resolve-variant.ts` implements and tests it. It reads `generated/variants.generated.ts`, a small index of layout ids, so drawing a portfolio never loads the catalog (the catalog is about 50 KB and is for the selection code). The hero's `data.layout` keeps working: a hero with no `design.variant` that says `center` is `hero.centered`.

## In use

- **Manual layout control** (`design-controls.tsx`, `builder.tsx`): the Design panel lists the section's three layouts with a description; choosing one changes `design.variant` at once. It makes no AI request. Each choice is an undoable step of its own (Undo, Redo, "Use the default layout", Reset design); undoing it restores only that section's design, never text typed since.
- **Regenerate design** (`/api/ai/regenerate`, `designSection` in `src/lib/server/ai/regenerate.ts`): the layout is settled without a model wherever the words or the page already say. A layout named in the wishes ("use the featured layout", `src/lib/ai/layout-intent.ts`) is applied with no call when it is all that was asked. A layout chosen earlier stays unless the wishes name another. Only when there are wishes and no layout is chosen does the single design call also carry the section's menu and choose the layout. Choices are checked by `validateDecision`, and the options a layout does not offer are reset (`restrictToLayout`). If the model cannot be used, the app's own rules choose: there is never a second call.
- **Chat** (`/api/ai/turn`, `src/lib/ai/chat-context.ts`): the truth, privacy, untrusted-text and operation rules are sent every turn. The catalogs are added by intent, read from the message, the portfolio and the selected facet with no model: general (none), edit-content (fields of the named and present sections only, the named ones in full), design (the layout menus of the named sections, or the theme list), build and anything unclear (everything, as before). The `set_layout` operation sets a registered layout and is refused for any other id.
- **Measurement** (`src/lib/server/ai/usage.ts`): each route records calls, latency, context size, loaded skill ids, intent, model and fallback status with the provider's own token counts. A record with no provider counts says "estimated". No prompt, reply or portfolio text is stored. The regenerate answer and the chat's final event carry the record as `usage`; the server log has one `[ai-usage]` line each.
- **Switch off**: `AI_SKILLS=off` gives the behaviour from before layouts can be chosen (no layout in design requests, the complete chat prompt).
- **Benchmark**: `npx vitest run --config vitest.bench.config.mts` (needs `AWS_PROFILE`, `AWS_REGION`; makes about 14 real calls) writes the before and after token counts to `BENCH_OUT`.

## Phase 4: the design director
- **Directions are data, not themes.** A direction sets whitelisted page tokens (no colours, so contrast is unchanged), a heading font, density, rhythm pattern, card size, button, image treatment, default motion and preferred and avoided layouts. `themeStyle` applies them after the theme and mode; the page root carries `data-direction` and `data-motion` only when set, so older portfolios draw exactly as before. Stored in `theme.direction`, `theme.motion` and `portfolio.profession` (all optional).
- **Pinned and automatic layouts.** A layout the person chose (picker, chat, or named in words) is pinned. A layout chosen by Prism AI or a plan carries `design.auto` and a later plan may replace it. Layouts saved before this field existed count as pinned.
- **`planDesign`** (`src/lib/skills/director.ts`) is deterministic: profession from the person (else the template, else the headline), direction, theme fixes only when the direction cannot be drawn with the theme, rhythm from the foundation pattern (at most two strong bands, none adjacent, no adjacent tints), layouts filtered by content (`layout-fit.ts`), the direction avoid list and a limit of two same-shape layouts in a row, and a contact button only from the profession words and the person real email or link. It never changes content, order or visibility, and it suggests missing sections instead of adding them.
- **AI use.** Choosing a direction, motion or profession, a plain regenerate and any wish that names a direction, motion, profession or layout use no AI. Only a wish that code cannot read makes one request (`POST /api/ai/design-plan`), which returns ids from fixed menus; invalid ids are dropped and the deterministic plan is used. There is never a call per section.
- **Quality checks** (`src/lib/quality`, tests in `tests/quality-checks.test.ts`): every code check a quality skill names is a real function that the tests show can fail. Checks marked manual name their procedure and where it was verified. Stylesheet checks cover the motion presets only (the `.pf[data-motion]` rules) and all transitions.
- **Adding a direction or profession**: add the folder, add the id to `manifest.json`, run the build. The build rejects duplicate keywords, unknown layouts and themes, and a direction with no matching motion or image treatment.
## Architecture in one page
```
skills/*            what a skill is: SKILL.md (people + model text), metadata.json, config.json (code-read settings)   ── npm run skills:build ──┐
src/lib/skills/main/SKILL.md                                                                                                                        ▼
generated/catalog.generated.ts    section skills and their layout menus      client      (layout picker, validation)
generated/variants.generated.ts   layout ids and defaults, about 3.5 KB       client + published page
generated/tokens.generated.ts     each direction's page tokens               client + published page
generated/config.generated.ts     direction, profession, foundation, motion  editor only (director, quality checks)
generated/registry.generated.ts   instruction text and the 60 non-section    server only (loader, design planner)
```
- The published page reads only `variants.generated.ts` and `tokens.generated.ts`. `tests/bundle-boundaries.test.ts` fails if it starts importing the catalog, the configuration, the director, the quality checks or any server module.
- The 3D viewer, the PDF reader and the chart are loaded with `next/dynamic`, so a portfolio that has none of them downloads none of their code (about 135 KB less JavaScript on a plain page, measured).
- A deployed server reads no file from `skills/`: instruction text is compiled into `registry.generated.ts`. Renaming the folder while the production build runs changes nothing (checked in Phase 5).
## Creating a skill
1. Make the folder: `skills/<category>/<name>/` with `SKILL.md`, `metadata.json` and, for a direction, profession, foundation or motion skill, `config.json`. Copy a neighbour.
2. Add the id to `skills/manifest.json` (`directions` or `professions`) when it is one of those. Section skills come from the block registry.
3. Write the rules people read in `SKILL.md`. Only the model-facing sections are ever sent (see `MODEL_SECTIONS`); foundation and motion skills are never sent, because code enforces them.
4. `npm run skills:build`. It validates the skill, the config schema (`src/lib/skills/schemas.mjs`), the cross-references (themes, layouts and motions that must exist, unique keywords, every layout has a composition shape) and rewrites the generated files. Commit them.
5. Quality skills list `checks` in `metadata.json`. A check is `code` (the `ref` must be a function in `src/lib/quality/registry.ts`, and `tests/quality-checks.test.ts` must show it can fail) or `manual` (a procedure and where it was verified). A skill may not claim a check that is neither.
## Registering a layout
1. Add `skills/sections/<section>/variants/<layout>.json` (id `<section>.<layout>`, its `whenToUse`, `requires`, allowed overrides). Its `renderer.config.variant` is its own id.
2. Draw it: add the component to `VARIANT_COMPONENTS` (`src/components/portfolio/variants*.tsx`). A test compares the two lists.
3. Give it a composition shape in `skills/foundations/composition/config.json` and a content rule in `src/lib/skills/layout-fit.ts` (a test fails for a non-default layout without one).
4. Add it to the direction and profession `layouts` lists that should prefer it, run `npm run skills:build`, then `npm test`. The default layout of a section must keep drawing exactly the markup recorded in `tests/fixtures/golden`.
## The design director
`planDesign` (`src/lib/skills/director.ts`) is pure code. Input: the portfolio and an optional choice (direction, motion, profession, layouts named in words). Steps: profession (chosen, else the template, else the headline), direction, theme fixes only where the direction cannot be drawn with the current theme or accent, section rhythm from the foundation pattern (at most two strong bands, none adjacent, no adjacent tints), layouts for sections the person has not pinned (must fit the content, must not be avoided by the direction, no third repeat of a shape), a contact button from the profession's words and the person's own email or link. It never changes content, order or visibility; missing sections are suggested, never added.
- A layout the person chose is pinned. A layout chosen by Prism AI or a plan carries `design.auto` and may be replaced. Saved layouts without the mark count as pinned.
- The editor applies a plan as one undo step that is laid over the current document, so words typed since are never reverted (`src/lib/look.ts`). Theme, mode, accent, direction, motion and profession use the same step. Undo is Ctrl/Cmd+Z, redo is Ctrl+Shift+Z, Ctrl+Y or Cmd+Shift+Z; a text field keeps its own undo.
- A wish that names a direction, motion, profession or layout is read by `interpretWishes` with no model. Only a wish that matches none of them makes one request (`POST /api/ai/design-plan`), which returns ids from fixed menus; anything else in the reply is dropped.
## AI routing and context assembly
| Request | Who decides | Calls |
|---|---|---|
| Choose a direction, motion, profession or layout; plain portfolio-wide regenerate; a layout named in words | code (`planDesign`, `detectLayoutRequest`) | 0 |
| Regenerate one section's design | one call; the layout menu is added only when wishes exist and no layout is pinned; invalid reply means the app's own rules | 0 or 1 |
| Regenerate one section's text | section rules, a batch per long section | 1 or more |
| Whole-page wish code cannot read | director prompt (plan part of the main skill, the profession's rules if known, two short menus) | 1 |
| Chat turn | `planChatContext` reads the message, the portfolio and the selection: general, edit-content, design, build or broad. Each intent gets only the catalogs it needs; an unclear request gets the complete prompt | 1 |
The chat core (`SYSTEM_CORE`, about 5,500 characters after Phase 5, 7,500 before) is sent every turn. Rules the app now enforces in code (file kinds for `attach_asset`, URL and length limits, asset lookup by key, layout ids, confirmation of remove and publish) are not repeated at length in the prompt. `tests/ai-prompt-safeguards.test.ts` pins every safeguard and operation of the older prompt.
## Token results
Provider-reported input tokens (Amazon Nova; mean of two runs, one call each unless stated; a small sample, not a promise for production). Original is the state before Phase 3, measured with the same portfolio in `.kiro/notes/phase3-benchmark.json`.
| Scenario | Original | Phase 4 | Phase 5 |
|---|---|---|---|
| General chat | 5,289 | 3,836 | 3,417 |
| Section content edit (chat) | 5,301 | 3,963 | 3,544 |
| Multi-section design request (chat) | 5,294 | 4,212 | 3,793 |
| Full portfolio generation (chat) | 4,902 | 4,950 | 4,531 |
| Section design regeneration (hero) | 516 | 514 | 431 |
| AI-selected layout (contact) ¹ | 533 | 846 | 763 |
| Explicit layout ("use the featured layout") | 656, 1 call | 0 calls | 0 calls |
| Whole-page design plan, free text ² | 4,406, 6 calls | 663, 1 call | 452, 1 call |
| Manual direction, motion, profession, layout; keyword wish; plain regenerate | not available | 0 calls | 0 calls |
¹ The original could not choose a layout, so it is not an equivalent comparison. ² The original figure is six per-section requests for a six-section page.
Output tokens and latency are in `.kiro/notes/phase5-benchmark.json`. They vary between runs (for example general chat 176 and 221 output tokens, 2.2 s and 2.1 s), so no speed-up is claimed.
## Security and validation
- Every AI route: same-origin check, signed-in user, request size cap (`readBody`), schema check, a per-user rate limit, at most two requests in flight per user, a time limit on every provider call, and no paid retry where the app has its own fallback (design requests and the planner). Nothing is saved by these routes; the browser saves through the portfolio API, which keys every item by owner.
- A file named in a chat turn must be the person's own upload (`u/<id>/...`) or a bundled sample. Résumé text, data files and earlier résumés are wrapped in `<untrusted_…>` tags and any tag-like text inside them is neutralized (`src/lib/ai/untrusted.ts`), so it cannot close its fence.
- Skill and layout ids from a person or a model are matched against a pattern and then looked up in a Map; unknown ids change nothing. Model facts not found in the conversation, the portfolio or the résumé are dropped (`groundOps`).
- Usage records (`src/lib/server/ai/usage.ts`) hold counts and kinds only: calls, failed calls, tokens, latency, outcome (`ok`, `failed`, `cancelled`) and a failure class (`throttled`, `access`, `timeout`, `unavailable`, `invalid-reply`, `unknown`). They never hold a prompt, a reply, an error message or portfolio text. Failed and cancelled requests leave a record too.
- Validation: `npm run skills:validate` (skill tree), quality checks (`src/lib/quality`), golden markup tests for every default layout, axe-core in Chrome on the published pages (see the Phase 5 notes).
## Testing and commands
| Command | What it does |
|---|---|
| `npm test` | About 900 unit tests. None reaches AWS: the session and the model provider are replaced |
| `npm run skills:build` / `skills:check` / `skills:validate` | Generate, verify and validate the skills |
| `npx tsc --noEmit` · `npm run lint` | Types and lint (0 errors, 0 warnings) |
| `npm run build` then `npm start` | Production build and server. The build runs `skills:check` first |
| `npx vitest run --config vitest.bench.config.mts` | Live benchmarks against Amazon Bedrock. Costs a little; needs `AWS_PROFILE` and `AWS_REGION`. Files: `tests/bench/*.live.ts` |
## Known limitations
- No skip-to-content link. The page has `main` and `nav` landmarks and a short section list, but a keyboard user tabs through the links first. Adding one changes the recorded page markup, so it needs its own change.
- Accessibility was checked with axe-core (WCAG 2.0 and 2.1 A and AA rules) on nine portfolios and 30 direction pages, plus tab order and focus rings. That is automated and partial. It is not a conformance claim, and it did not include a screen reader, zoom to 400% or forced-colours mode.
- A portfolio with many sections can show the menu button instead of the links on a wide screen, because the bar measures itself and switches when the links do not fit.
- Token figures come from two runs per scenario on one sample portfolio. Output tokens and latency vary between runs.
- The per-user rate limit and in-flight limit live in one server's memory, so several instances allow a small multiple.
- The keyboard-focus check in the quality skills is manual. Phase 5 ran it on the published page; the editor's own panels were checked for shortcuts, not for focus rings.
