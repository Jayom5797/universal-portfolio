# Prism · Requirements

Prism was named Universal Portfolio in the original brief; the requirements are unchanged by the rename.

Source: `Universal_Portfolio_Brief.md` plus decisions made with the owner on 19 Dec 2026. Each requirement names the check that proves it. Status lives in [README_CLAIMS.md](README_CLAIMS.md).

## Decisions

| Topic | Decision |
|---|---|
| Stack | Next.js 16 + TypeScript, Tailwind 4, shadcn/ui, dnd-kit, Zod, model-viewer, three.js STLLoader, Recharts, PDF.js |
| AWS | Amplify Gen 3 hosting, Amplify Gen 3 auth and managed Postgres, Amazon S3 for uploads |
| Limits | Models 25 MB (GLB, STL). PDFs 10 MB. Images 5 MB (PNG, JPEG, WebP) |
| Guests | Draft in browser localStorage; uploads and publishing need an account; guest draft can be imported after sign-up |
| Public pages | Server-rendered from an explicit published snapshot at `/p/<slug>` |
| AI | None in the MVP |
| Season framing | "Winter Wrap · My 2026" year-in-review preset, built from the same blocks; pitch: get your work online before winter placement season |

## P0 user stories

| ID | Story | Acceptance check |
|---|---|---|
| R1 | As a visitor I can browse templates and open example portfolios. | Landing lists every preset; `/examples/<id>` renders each; examples carry a demo banner. `guest-flow.cjs` |
| R2 | As a visitor I can try the editor without an account. | `/editor` onboarding opens the builder; edits survive reload. `guest-flow.cjs` |
| R3 | As a user I can add, edit, reorder (pointer and keyboard), duplicate, hide and delete sections. | Keyboard reorder and hide verified in `guest-flow.cjs` |
| R4 | As a user I can change theme, mode and accent without losing content. | Rendered text identical before and after theme switch (`guest-flow.cjs`); block data unchanged (`core.test.ts`) |
| R5 | As a user I can preview desktop and mobile. | Device toggle; no horizontal overflow at 390 px (`guest-flow.cjs`) |
| R6 | As a user I can sign up, sign in and keep drafts in the cloud. | `owner-flow.cjs`: sign up, edit, reload |
| R7 | As a user I can publish and unpublish at a stable URL; drafts stay private. | `owner-flow.cjs`: 404 before publish, 200 after, draft edits invisible until republish, 404 after unpublish |
| R8 | As a mechanical engineer I can upload a GLB or STL and visitors can rotate, zoom, reset and go full screen. | `owner-flow.cjs` upload + anonymous signed URL; STL canvas in `guest-flow.cjs` |
| R9 | Invalid files produce usable errors. | Wrong extension (client), fake GLB (server signature check) in both e2e suites; limits in `core.test.ts` |
| R10 | Another account cannot read my draft or my files. | `owner-flow.cjs` second-user checks; RLS policies in `migrations/` |
| R11 | Developer and CAD presets fully demonstrated. | `/examples/developer`, `/examples/mechanical` |
| R12 | Demo data is fictional and labelled. | `isDemo` banner, "(demo)" names, "Sample" text in files |

## P1

| ID | Story | Acceptance check |
|---|---|---|
| R13 | Architecture, research, teaching, finance presets use the shared blocks. | `core.test.ts` validates every preset; examples render |
| R14 | GitHub import of public repositories with error handling (bad user, rate limit, empty). | Manual check (calls api.github.com) |
| R15 | Charts from typed values or pasted CSV with line-numbered errors. | Manual check |
| R16 | Publish metadata (title, description, Open Graph). | `generateMetadata` in `src/app/p/[slug]/page.tsx` |

## Deferred (from the brief)

Drag-anywhere layout, native CAD conversion (STEP, SolidWorks, DWG), LinkedIn import, verified credential badges, custom domains, marketplace, AI writing help, team editing.
