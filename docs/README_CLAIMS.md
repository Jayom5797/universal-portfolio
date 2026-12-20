# README claims ledger

One row per README claim. Status: `built` (exists and was checked), `partial`, `planned`. Checked 19 Dec 2026.

| Claim | Status | Evidence |
|---|---|---|
| 8 templates incl. Winter Wrap and Blank | built | `src/lib/presets.ts`; `tests/core.test.ts` validates each; `guest-flow.cjs` renders each example |
| 4 themes × light/dark, 6 accents | built | `src/lib/themes.ts`; theme switch check in `guest-flow.cjs` |
| 19 block types | built | `src/blocks/definitions.ts` (19 entries) |
| Forms generated from field lists | built | `src/components/editor/field-form.tsx` |
| Drag and keyboard reorder | built | `section-list.tsx`; keyboard reorder check in `guest-flow.cjs` |
| Show/hide, duplicate, delete | built | hide check in `guest-flow.cjs`; duplicate and delete exercised manually in code review only |
| Desktop and mobile preview; no overflow at 390 px | built | `guest-flow.cjs` (4 pages, 0 px overflow) |
| Autosave of valid docs; invalid input explained | built | `guest-flow.cjs` (unsafe link rejected with "Not saved:") |
| Theme switch never changes content | built | `core.test.ts`, `guest-flow.cjs` |
| Guest draft in browser, survives reload | built | `guest-flow.cjs` |
| Guest draft import after sign-up | partial | Code in `src/app/dashboard/page.tsx`; not covered by an automated test |
| GLB viewer: rotate, zoom, reset, full screen, fallback | built | three.js in `model-viewer.tsx` (replaced Google model-viewer to reach individual parts); load checked in `guest-flow.cjs`, `owner-flow.cjs`. Full screen not automated |
| GLB exploded view (slider, − / +, keyboard, camera follows) | built | `model-viewer.tsx`; `explode-flow.cjs` (12-part sample GLB, 11 checks). Not tried on a real customer CAD GLB yet |
| STL viewer | built | `model-viewer.tsx`; WebGL canvas checked in `guest-flow.cjs` |
| PDF preview with paging and download | built | `pdf-viewer.tsx`. `pdf-upload.cjs` uploads generated multi-page and image-based PDFs. Five real CAD drawing PDFs (3 to 9 pages, JPEG-based) uploaded without a crash and rendered 20/20 next to the 3D viewers; paging 1→2 checked. Those files are not in the repo |
| Charts from values or CSV, line-numbered errors | built | `tools-flow.cjs` |
| GitHub import with error messages | built | `tools-flow.cjs` (real API, user octocat; unknown-user message). Rate-limit message not triggered in tests |
| Sign up / sign in with Amplify Gen 3 auth | built | `owner-flow.cjs` on local and on the deployed preview |
| Owner-only drafts, other account blocked | built | RLS in `migrations/`; `owner-flow.cjs` second-user checks |
| Publish snapshot, drafts private until republish, unpublish | built | `owner-flow.cjs` |
| Uploads: presigned POST, size/type limits, signature check, invalid deleted | built | `owner-flow.cjs` (real GLB accepted, fake GLB rejected); limits in `core.test.ts` |
| Private bucket, signed URLs for owner and published snapshots | built | `owner-flow.cjs` anonymous signed-URL check; bucket public access block set |
| Publish metadata (title, description, Open Graph) | built | `generateMetadata` in `src/app/p/[slug]/page.tsx`; not inspected in a social preview |
| One failing block cannot crash the editor | built | `block-boundary.tsx` wraps every section |
| Security headers incl. CSP | built | `next.config.ts`; CSP issue found and fixed on the deployed preview |
| Deployed on AWS Amplify Gen 3 (preview) | built | `https://preview-yl63--universal-portfolio.amplify.app`, both e2e suites passed there |
| Deployed to production | built | `https://universal-portfolio.amplify.app`; guest-flow (23 checks) and tools-flow (5) passed there. Signed-in flow tested on preview only, to keep test accounts out of production |
| One-command teardown | partial | `scripts/aws-teardown.ps1` status mode run; `-Destroy` not run (it would delete the live app) |
| Prism AI entry points (Build with Prism AI / Build Manually) | built | dashboard and guest editor; `ai-flow.cjs` |
| Résumé upload and extraction (PDF, DOCX) | built | `ai-flow.cjs` on 4 fictional résumés (2 PDF, 2 DOCX): name, employers and education filled; local and preview |
| Profession detection and profession-specific questions | built | `ai-flow.cjs` prints them; checked on developer, mechanical, teacher, researcher |
| Template recommendations with previews | built | Shown and applied in `ai-flow.cjs` |
| Editing by instruction (theme, move), undo | built | `ai-flow.cjs`: 4/4 personas |
| Files in the chat (3D model placed for a named project) | built | `ai-flow.cjs` mechanical persona |
| GitHub import from the chat | built | `ai-flow.cjs` developer persona |
| Confirmation before publish and before showing email/location | built | `ai-flow.cjs`, `ai-ops.test.ts` |
| No invented employers, roles or numbers | built | `grounding.ts` + `grounding.test.ts`; `ai-flow.cjs` employer check; dropped inventions seen in real runs ("30%", a PhD turned into a job) |
| Persistent conversation | built | `ai-flow.cjs` reload check |
| Completeness score and suggestions | built | `completeness.ts`, unit test |
| Streaming replies | built | Reply text streams as JSON lines; seen in the UI |
| Rate limiting | partial | Per server instance, in memory |
| LinkedIn or other profile imports | planned | Only GitHub is supported; no permitted LinkedIn API |
| Prism AI tested on production | partial | Production deploy verified (route 401 without sign-in); full AI flow tested on preview only to keep test accounts out of production |
| Future scope items | planned | Listed as planned in README only |
