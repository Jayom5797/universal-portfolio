# Prism · Technical design

Naming: user-facing names follow [BRAND.md](BRAND.md) (Prism Builder, facets, Prism Profile). Code keeps the internal terms block, preset and portfolio.

## Content model

One versioned JSON document per portfolio (`src/lib/schema.ts`, `SCHEMA_VERSION = 1`):

| Part | Shape | Notes |
|---|---|---|
| `profile` | name, headline, bio, location, email, avatar, links | Shared by hero and contact blocks |
| `theme` | `{ id, mode, accent }` | Look only. Never touches content |
| `blocks[]` | `{ id, type, visible, title, data }` | `data` validated by the block's own Zod schema |
| `presetId`, `isDemo` | strings / boolean | Preset only seeds; `isDemo` shows the demo banner |

`parseDoc` (`src/lib/doc.ts`) validates the envelope, then each block against the registry, and rejects unknown block types instead of dropping them. `migrateDoc` is the hook for future schema versions.

## Block registry

`src/blocks/definitions.ts` holds every block as data: type, label, category, Zod schema, defaults and a declarative field list. The editor builds all forms from the field list (`src/components/editor/field-form.tsx`), so adding a block means one definition and one renderer. Renderers live in `src/components/portfolio/blocks.tsx` and are shared by the editor preview, the examples and the public page.

## Presets and themes

- `src/lib/presets.ts`: a preset is an ordered list of block types with fictional demo data. It seeds a document and never restricts it.
- `src/lib/themes.ts`: a theme is CSS custom properties (fonts, spacing, radius, card style, heading treatment) plus light/dark palettes and six accents. `themeStyle()` turns settings into variables on the `.pf` root. Layouts use container queries, so the mobile preview frame behaves like a phone.

## Persistence and publishing

```
browser (editor) ──Data API + RLS──► portfolios (owner-only drafts)
        │                         └► published_portfolios (public snapshots)
        └─presigned POST──► S3 u/<userId>/<uuid>.<ext>
server (/p/[slug]) ──anon Data API──► published_portfolios ──► signed GET URLs for its assets
```

| Table | Read | Write |
|---|---|---|
| `portfolios` | owner | owner |
| `published_portfolios` | anyone | owner, and only for a portfolio and slug they own |
| `assets` | owner | owner |

Drafts and snapshots are separate tables, so no column of a draft is ever readable by another account. Publishing copies the validated draft into the snapshot table; unpublishing deletes the snapshot.

## Uploads

1. Browser checks extension and size (`src/lib/uploads.ts`).
2. `POST /api/assets/presign` checks the session, picks the key `u/<userId>/<uuid>.<ext>`, returns a presigned POST whose policy fixes the content type and the maximum size, so S3 enforces both.
3. Browser uploads straight to S3, which skips the 6 MB request limit of the app's compute.
4. `POST /api/assets/confirm` reads the object's size and first bytes, checks the file signature (glTF, %PDF-, PNG, JPEG, WebP, ASCII/binary STL) and deletes the object if it fails.
5. The bucket is private. Owners get 1-hour signed URLs through `POST /api/assets/urls` (own keys only); public pages sign the keys in the published snapshot on the server.

## Security headers

`next.config.ts` sets a CSP (self, the backend URL, S3, api.github.com, `wasm-unsafe-eval` for the viewers), HSTS, `X-Frame-Options: DENY`, `nosniff`, a referrer policy and a permissions policy.

## Fixed: PDF upload crashed the editor (20 Dec 2026)

- Cause: the viewer called `destroy()` on the PDF.js document proxy when the file changed. PDF.js 6 moved `destroy()` to the loading task, so the cleanup threw and React unmounted the editor. Fix: destroy the loading task; every section is now wrapped in an error boundary.
- Second issue found with real CAD exports (JPEG pages): pages often stayed blank on the CAD page. Measured: 0 of 5 failed alone, about 12 of 15 failed next to the WebGL viewers. Fixes: the STL viewer draws only while visible and moving; PDF pages render into a `willReadFrequently` (CPU-backed) canvas; decoder assets (`wasm`, `iccs`, `cmaps`, `standard_fonts`) are served from `/pdfjs/`; a "Rendering page" indicator shows during the 3 to 7 s render. After: 20 of 20.

## 3D viewer and exploded view

GLB and STL both render with three.js (`src/components/media/model-viewer.tsx`). Google model-viewer was dropped because it does not expose individual parts. Parts are found by descending from the root through single-child wrapper nodes and taking the children of the first node that branches; failing that, the individual meshes. Each part moves along the line from the assembly centre to its own centre, up to 1.2× that distance, converted into its parent's coordinate frame. The camera distance scales with the exploded size. Rendering is on demand and at most one frame is queued per tick (an earlier version queued two, which doubled the frame count every tick and froze the page).

## Known gaps

- Uploaded files are not deleted when they are removed from a block or when a portfolio is deleted (no cleanup job yet).
- Preview and production share one S3 bucket (keys are per user, so data does not mix, but cleanup must target user folders).
- Email verification is off, so sign-up is instant for judges.
- An occasional 401 from the asset routes while signed in was seen in testing; the client refreshes the session and retries once. Root cause not confirmed.
