<div align="center">

<img src="public/brand/prism-mark.png" width="72" alt="Prism mark" />

### Prism · a universal no-code portfolio platform

**Your work has a spectrum. Let it show.**

One identity. Your complete professional spectrum.

Prism brings the work, credentials and accomplishments of people in any profession together into one interactive professional identity, with no code. A developer shows repositories, a mechanical engineer shows a CAD assembly visitors can rotate and pull apart, a teacher shows lessons and a researcher shows papers; Prism Templates decide what to show, themes decide how it looks, and switching either never loses content.

Built by **DeadCode Labs** for WeMakeDevs Winter Hacks 2026

![Prism Templates](https://img.shields.io/badge/Prism_Templates-8-7c5cff?style=for-the-badge) ![Themes](https://img.shields.io/badge/themes-4_%C3%97_light%2Fdark-3b82f6?style=for-the-badge) ![Facets](https://img.shields.io/badge/facet_types-19-14b8c6?style=for-the-badge) ![Season](https://img.shields.io/badge/new-Winter_Wrap_2026-f2a93b?style=for-the-badge)

![Next.js](https://img.shields.io/badge/Next.js_16-000?style=flat-square&logo=nextdotjs) ![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white) ![AWS Amplify](https://img.shields.io/badge/AWS_Amplify_Gen_3-ff9900?style=flat-square&logo=awsamplify&logoColor=white) ![Amazon S3](https://img.shields.io/badge/Amazon_S3-569a31?style=flat-square&logo=amazons3&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?style=flat-square&logo=postgresql&logoColor=white) ![Tailwind](https://img.shields.io/badge/Tailwind_4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white) ![three.js](https://img.shields.io/badge/three.js-000?style=flat-square&logo=threedotjs)

[Run it](#-run-it) · [Modes](#-who-it-is-for) · [Features](#-what-prism-does) · [Architecture](#%EF%B8%8F-architecture) · [Tech stack](#-tech-stack) · [Future scope](#-future-scope) · [Team](#-meet-the-developers) · [For developers](#%EF%B8%8F-for-developers)

![Prism landing page](docs/images/landing.png)

</div>

---

## 🚀 Run it

Requirements: Node.js 22.12+, npm, AWS CLI v2 with Amplify Gen 3 (`aws amplifygen3`) and an AWS account.

```bash
git clone <this-repo-url> universal-portfolio
cd universal-portfolio
npm ci
aws amplifygen3 backend info -e preview --app universal-portfolio --output json   # copy BackendUrl and PublishableKey into .env.local
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Copies the PDF.js worker into `public/`, starts Next.js on http://localhost:3000 |
| `npm run build` | Production build (the same build Amplify runs) |
| `npm test` | Vitest unit tests: presets, schema validation, theme independence, upload rules, file signatures |
| `npm run typecheck` · `npm run lint` | TypeScript and ESLint |
| `npm run samples` | Regenerates the demo files in `public/samples` (GLB, STL, PDFs, SVGs) |
| `aws amplifygen3 deploy` | Builds and deploys to the `preview` environment and applies `migrations/` |
| `./scripts/aws-teardown.ps1` | Lists every AWS resource the project created; `-Destroy` deletes all of them after you type the app name |

The guest editor and the example pages work without any keys. Sign-in, cloud drafts, uploads and publishing need the Amplify backend URL and publishable key in `.env.local`, plus AWS credentials that can reach the S3 bucket.

---

## 🧩 The problem

<table>
<tr>
<td width="33%">

### 🧱 Work does not fit a résumé

A mechanical engineer's best evidence is a CAD model. A PDF résumé or a screenshot cannot show the geometry, and building a site with an interactive 3D viewer takes web skills most engineers do not have.

</td>
<td width="33%">

### 🧩 Builders assume one profession

Most portfolio builders are tuned for designers or developers. Teachers, researchers, architects and analysts end up forcing lessons, papers, plans and dashboards into image galleries.

</td>
<td width="33%">

### ❄️ The deadline is winter

Placement and internship applications cluster around the winter break. Students spend those weeks assembling work from drives, repos and folders instead of presenting it.

</td>
</tr>
</table>

---

## 💡 The solution

**Prism** is one builder and one renderer with a shared library of facets, so any profession can show its work in the format that work actually comes in.

- 🧭 **Prism Templates** seed a sensible set of facets for developers, CAD engineers, architects, researchers, teachers and analysts, plus a blank start.
- 🎨 **Themes are separate from content.** Minimal, Editorial, Technical and Showcase, each light or dark, with six accents. Switching changes only CSS variables.
- 🧊 **Real work samples:** rotatable GLB and STL models with an exploded view for assemblies, in-page PDF previews, charts from typed values or CSV, GitHub repository import, publication entries with DOI links.
- ❄️ **Winter Wrap · My 2026:** a year-in-review template (highlights, numbers by month, milestones, plans for 2027) to share over the holidays, then turn into a hiring portfolio by switching template sections, not rewriting.
- 🤖 **Prism AI** builds the portfolio by conversation: upload a résumé or just talk, and it fills your facets, recommends a template and edits on request ("move my achievements above education", "minimal dark theme", "undo"), using Amazon Nova on Bedrock.
- 🔗 **Publish your Prism** to a Prism Profile at `/p/your-name`: a server-rendered page from an explicit snapshot.

> Nothing is public until you publish your Prism. Later edits stay private until you publish again, and another account can never read your draft or your uploaded files.

---

## 🔀 Who it is for

| Mode | Audience | What it unlocks |
|---|---|---|
| Guest | Anyone visiting | Full Prism Builder with all facets and themes; draft kept in this browser; sample files only |
| Prism AI | Signed-in users who would rather talk than fill forms | Résumé reading (PDF, DOCX), questions about what is missing, template recommendations, editing by instruction, files in the chat, undo |
| Signed-in | People who want a live page | Cloud drafts, uploads to S3 (models, PDFs, images), publish / unpublish, import of the guest draft |
| Visitor | Recruiters, clients, friends | The Prism Profile at `/p/<slug>`, with interactive models and documents |

---

## 🔥 What Prism does

### 1 · Facet registry and Prism Builder

<sub>`src/blocks/definitions.ts` · `src/components/editor/builder.tsx` · `src/components/editor/field-form.tsx` · `src/components/editor/section-list.tsx`</sub>

| Feature | File | What the code does |
|---|---|---|
| 19 facet types | `definitions.ts` | Each facet is data: Zod schema, defaults and a declarative field list |
| Generated forms | `field-form.tsx` | Builds text, list, tag, select, toggle and upload fields from the field list |
| Reorder | `section-list.tsx` | dnd-kit drag handles; keyboard reorder with Space and arrow keys, with screen-reader announcements |
| Show / hide, duplicate, delete | `section-list.tsx` | Per-section controls; delete asks for confirmation |
| Live preview | `builder.tsx` | Desktop and phone-width preview of the same renderer the public page uses |
| Autosave | `builder.tsx` | Debounced save of valid documents only; invalid input shows the exact field and reason |

### 2 · Prism Templates and themes

<sub>`src/lib/presets.ts` · `src/lib/themes.ts` · `src/app/examples/[preset]/page.tsx`</sub>

| Template | Signature facet | Example |
|---|---|---|
| Developer / Engineer | GitHub import and project cards | `/examples/developer` |
| Mechanical / CAD Engineer | GLB gear assembly and STL bracket viewers, drawing PDF | `/examples/mechanical` |
| Architecture / Civil | Render gallery, plan PDF, massing model | `/examples/architecture` |
| Research / Academic | Publications with DOI links, paper PDF | `/examples/research` |
| Teaching / Education | Lesson resources with PDFs | `/examples/teaching` |
| Finance / Analytics | KPI cards and charts, report PDF | `/examples/finance` |
| Winter Wrap · My 2026 | Year in numbers chart, highlights, milestones | `/examples/winter-wrap` |
| Blank / General | Hero, about, contact | — |

Every example person and number is fictional and the page carries a demo banner.

![CAD example portfolio](docs/images/example-cad.png)

### 3 · Interactive media

<sub>`src/components/media/model-viewer.tsx` · `pdf-viewer.tsx` · `chart.tsx` · `src/components/editor/block-tools.tsx`</sub>

| Tool | Format | What the code does |
|---|---|---|
| three.js GLTFLoader (Draco, Meshopt) + OrbitControls | GLB | Rotate, zoom, reset, full screen; fallback image and message if loading fails |
| Exploded view | GLB assemblies | Slider plus − / + buttons push each part away from the assembly centre and back the camera off to keep them in frame. Needs parts exported as separate objects; single-mesh files show no control |
| three.js STLLoader + OrbitControls | STL (ASCII or binary) | Centres and frames the mesh, configurable colour, same controls |
| PDF.js | PDF | Page-by-page canvas preview with paging and optional download |
| Recharts | Values or CSV | Bar, line or pie in theme colours; CSV errors name the bad line |
| GitHub REST API | Public repos | Imports up to 6 non-fork repos; clear messages for unknown user, rate limit and empty results |

### 4 · Accounts, publishing and uploads

<sub>`src/lib/portfolios.ts` · `src/app/p/[slug]/page.tsx` · `src/app/api/assets/*` · `migrations/20261219150000_create_portfolios.sql`</sub>

| Step | Mechanism |
|---|---|
| Sign up / sign in | Amplify Gen 3 email and password auth; session kept in a cookie so server routes can identify the user |
| Drafts | `portfolios` table, row level security: owner only |
| Publish | Validated copy into `published_portfolios`; anyone may read snapshots, only the owner may write them |
| Upload | Presigned S3 POST with fixed content type and size limit (25 MB models, 10 MB PDFs, 5 MB images), then a server check of the file signature; failures are deleted |
| Serving files | Private bucket; signed GET URLs generated per request for the owner or for keys in a published snapshot |

![Editor with live preview](docs/images/editor.png)

### 5 · Prism AI

<sub>`src/components/ai/prism-ai-panel.tsx` · `src/app/api/ai/turn/route.ts` · `src/lib/ai/` · `src/lib/server/ai/`</sub>

| Step | File | What the code does |
|---|---|---|
| Entry points | `src/app/dashboard/page.tsx`, `src/app/editor/page.tsx` | "Build with Prism AI" or "Build Manually" when creating a Prism; Prism AI is also a tab in Prism Builder, so chat and manual editing share one draft |
| Résumé reading | `src/lib/server/ai/extract.ts` | Text from PDF (unpdf) or DOCX (mammoth), read from the user's own S3 upload; scanned résumés are reported, not guessed |
| Fact extraction | `src/lib/server/ai/resume.ts` | A focused Nova call copies facts into a strict schema with no phone, address or grade fields; plain code maps them to facets, filling empty facets before adding new ones |
| Conversation | `src/lib/server/ai/prompt.ts` | The facet catalog is generated from the registry; the model asks one to three profession-specific questions and returns operations, quick replies, template suggestions and missing information as JSON |
| Validated edits | `src/lib/ai/ops.ts` | Each operation is applied to the real document and validated; the user sees ✓ or ✗ with the reason for every change. Duplicates are refused; a 3D model aimed at a project card goes into a 3D model facet named after the project |
| Anti-fabrication | `src/lib/ai/grounding.ts` | Roles, organisations, degrees, titles, issuers and every number the model writes must appear in what the user shared or the portfolio; otherwise the change is dropped and shown as not applied |
| Confirmation and undo | `src/components/editor/builder.tsx` | Publishing, unpublishing, removing a facet and making email or location public wait for a Confirm click; each AI change set is one undo step |
| History | `migrations/20261220053000_prism_ai_conversations.sql` | One conversation per portfolio, owner-only by row level security |

![Prism AI building a teacher's portfolio from a résumé](docs/images/prism-ai.png)

---

## 🏗️ Architecture

The core: one document model drives the editor, the examples and the public page.

```mermaid
flowchart LR
  P[Profession preset] -->|seeds| D[Portfolio document<br/>profile + blocks + theme]
  T[Theme tokens] -->|CSS variables| R
  D --> V{Zod validation<br/>per block}
  V --> E[Editor + live preview]
  V --> R[Shared block renderers]
  E --> R
  classDef core fill:#2a2350,color:#fff,stroke:#7c5cff
  classDef side fill:#eef6ff,color:#1e2a4a,stroke:#14b8c6
  class D,V,R core
  class P,T,E side
```

The publishing and storage path, with what each part can read.

```mermaid
flowchart LR
  B[Browser editor] -->|Data API + RLS| PG[(Postgres<br/>portfolios: owner only)]
  B -->|publish| SNAP[(published_portfolios<br/>public read)]
  B -->|presigned POST| S3[(S3 private bucket<br/>u/userId/uuid.ext)]
  B -->|presign / confirm| API[Next.js route handlers]
  API -->|HeadObject + signature check| S3
  PUB[/p/slug server render/] -->|anon read| SNAP
  PUB -->|signed GET URLs| S3
  classDef core fill:#2a2350,color:#fff,stroke:#7c5cff
  classDef store fill:#eef6ff,color:#1e2a4a,stroke:#14b8c6
  class B,API,PUB core
  class PG,SNAP,S3 store
```

Prism AI: the model proposes, the browser applies and validates, the user confirms anything public or destructive.

```mermaid
flowchart LR
  U[User message, résumé, files] --> R[/api/ai/turn: auth, rate limit, ownership/]
  R -->|résumé text| X[Fact extraction, Nova] --> M[Facts to operations, plain code]
  R --> C[Conversation turn, Nova]
  M --> G{Grounding check}
  C --> G
  G -->|operations| B[Browser: apply one by one, parseDoc]
  B -->|needs consent| K[Confirm card]
  B --> D[(Draft, undo step, live preview)]
  classDef core fill:#2a2350,color:#fff,stroke:#7c5cff
  classDef store fill:#eef6ff,color:#1e2a4a,stroke:#14b8c6
  class R,X,C,G,B core
  class D,K,M,U store
```

The whole system on AWS.

```mermaid
flowchart TB
  U[Visitor or owner] --> AMP[AWS Amplify Gen 3 hosting<br/>Next.js SSR, managed firewall]
  AMP --> AUTH[Amplify Gen 3 auth]
  AMP --> DB[(Amplify Gen 3 managed Postgres)]
  AMP --> S3[(Amazon S3 assets bucket)]
  U -->|direct upload / download| S3
  U -->|repo import| GH[GitHub public API]
  classDef aws fill:#2a2350,color:#fff,stroke:#7c5cff
  classDef ext fill:#eef6ff,color:#1e2a4a,stroke:#14b8c6
  class AMP,AUTH,DB,S3 aws
  class U,GH ext
```

### How the processes talk to each other

| Link | Mechanism |
|---|---|
| Browser → Postgres | Amplify Gen 3 Data API with the user's JWT; RLS policies in `migrations/` decide every row |
| Browser → S3 | Presigned POST (upload) and signed GET URLs (read); bucket blocks all public access and plain HTTP |
| Route handlers → session | `createServerAuth` reads the session cookie the browser client writes |
| Route handlers → S3 | AWS SDK v3 with the Amplify S3 integration's scoped role |
| Public page → Postgres | Anonymous Data API client; can read published snapshots only |

---

## 🧰 Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui (Base UI), lucide icons |
| Editor | dnd-kit (pointer + keyboard sorting), Zod 4 |
| Media | three.js (GLTFLoader with Draco and Meshopt for GLB, STLLoader for STL), PDF.js, Recharts |
| Hosting | AWS Amplify Gen 3 (Next.js adapter, managed WAF) |
| Auth and data | Amplify Gen 3 auth and managed Postgres with row level security |
| Files | Amazon S3 with presigned POST and signed GET |
| Tests | Vitest (unit), Playwright + Chromium (end to end) |

AI used:

| Model or service | What it does |
|---|---|
| Amazon Nova 2 Lite (`us.amazon.nova-2-lite-v1:0`) on Amazon Bedrock | Résumé fact extraction and conversation turns, with structured JSON output |
| Amazon Nova Lite (`us.amazon.nova-lite-v1:0`) on Amazon Bedrock | Fallback when Nova 2 Lite fails |

Only Amazon first-party models are allowed; the server ignores any other id in `AI_MODEL_IDS`. Credentials and inference stay server-side.

---

## 🔭 Future scope

| Component | Today | Planned | Why |
|---|---|---|---|
| Uploaded files | Kept until the bucket is deleted | Delete files no draft or snapshot references | Storage cost and privacy |
| CAD formats | GLB and STL; exploded view for multi-part GLB | STEP conversion on upload | Engineers export STEP more often than GLB |
| Credentials | Self-reported or source-linked | Issuer-verified badges | A link is not proof |
| Email | Verification off for instant sign-up | Require verification | Prevent typo and throwaway accounts |

```mermaid
flowchart LR
  A[Today: GLB/STL + links] --> B[File cleanup job] --> C[STEP conversion] --> D[Verified credentials]
  classDef s fill:#2a2350,color:#fff,stroke:#7c5cff
  class A,B,C,D s
```

Other planned work: video and audio embeds, custom domains, ORCID and Crossref import for publications, more seasonal templates.

---

## 🛡️ Security notes

| Topic | Behaviour |
|---|---|
| 🌐 Network | Needs the Amplify backend and S3. The guest editor and examples run with no backend; GitHub import calls api.github.com from the browser |
| 🔒 Data access | RLS on every table; drafts are owner-only; snapshots are public only after Publish; second-account access checked in `tests/e2e/owner-flow.cjs` |
| 📁 Uploads | Type and size enforced by S3 policy, file signature checked on the server, private bucket, signed URLs only |
| 🧯 Destructive actions | Deleting a section or portfolio and unpublishing all ask first; `aws-teardown.ps1 -Destroy` requires typing the app name |
| 🔑 Secrets | `.env*` and `.secrets/` are git-ignored; the browser gets only the publishable key |
| 🧪 Headers | CSP, HSTS, X-Frame-Options DENY, nosniff, referrer and permissions policies |
| 🤖 Prism AI | Résumé text is treated as untrusted data and is never stored in the portfolio; answers are checked against what the user shared; per-user limits of 20 turns per 10 minutes and 150 per day (kept in server memory, so approximate across instances) |
| ⚠️ Known limitations | Email verification is off; removed uploads are not deleted from S3; an occasional 401 from asset routes while signed in was seen in testing and is handled by one session refresh and retry (root cause not confirmed) |

---

## 👥 Meet the Developers

<div align="center">

**DeadCode Labs**

<table>
<tr>
<td align="center">

**Om Singh**

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github)](https://github.com/Jayom5797) [![LinkedIn](https://img.shields.io/badge/LinkedIn-0a66c2?style=for-the-badge&logo=linkedin)](https://www.linkedin.com/in/5797omsingh/) [![Portfolio](https://img.shields.io/badge/Portfolio-1d4ed8?style=for-the-badge)](https://om07.vercel.app/)

</td>
<td align="center">

**Utsav Singh**

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github)](https://github.com/Utsav-Singh-35) [![LinkedIn](https://img.shields.io/badge/LinkedIn-0a66c2?style=for-the-badge&logo=linkedin)](https://www.linkedin.com/in/utsavsingh35/) [![Portfolio](https://img.shields.io/badge/Portfolio-1d4ed8?style=for-the-badge)](https://utsavsingh35.vercel.app/)

</td>
<td align="center">

**Vikas Tiwari**

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github)](https://github.com/Cyberexe1) [![LinkedIn](https://img.shields.io/badge/LinkedIn-0a66c2?style=for-the-badge&logo=linkedin)](https://www.linkedin.com/in/1045-vikas-tiwari/) [![Portfolio](https://img.shields.io/badge/Portfolio-1d4ed8?style=for-the-badge)](https://www.vikas-tiwari.in)

</td>
</tr>
</table>

</div>

---

## 🛠️ For developers

<details>
<summary><b>Repository layout</b></summary>

| Path | Contents |
|---|---|
| `src/blocks/definitions.ts` | Block registry: schemas, defaults, field lists |
| `src/components/portfolio/` | Shared renderers and asset resolver |
| `src/components/editor/` | Builder, generated forms, section list, upload field, GitHub and CSV tools |
| `src/components/media/` | 3D, PDF and chart components |
| `src/lib/` | Schema, document validation, presets, themes, persistence, upload rules |
| `src/lib/server/` | Server-only session and S3 helpers; `ai/` holds the model chain, prompt, résumé extraction and rate limit |
| `src/lib/ai/` | Prism AI protocol, operation engine, grounding check, completeness score |
| `src/components/ai/` | The Prism AI panel |
| `src/app/` | Landing, examples, guest editor, auth, dashboard, owner editor, public page, asset API |
| `migrations/` | Postgres schema with RLS policies |
| `scripts/` | Sample generator, PDF.js asset copy, AWS teardown |
| `tests/` | Vitest unit tests and Playwright end-to-end scripts |
| `docs/` | Requirements, design, claims ledger, submission write-up |

</details>

<details>
<summary><b>Prerequisites</b></summary>

Node.js 22.12 or later, npm, AWS CLI v2 (latest, for `aws amplifygen3`). Playwright with Chromium for the end-to-end scripts. Docker is optional; without it the Amplify local stack and `db query` do not run, so develop against the cloud `preview` backend.

</details>

<details>
<summary><b>Configuration</b></summary>

```bash
AMPLIFY_BACKEND_URL=https://<branch>--universal-portfolio.backend.amplify.app
AMPLIFY_BACKEND_PUBLISHABLE_KEY=<publishable key>
BUCKET_NAME=universal-portfolio-assets-<account-id>
BUCKET_REGION=us-east-1
```

| Variable | Used by | Notes |
|---|---|---|
| `AMPLIFY_BACKEND_URL` | Browser and server | Set automatically on Amplify deployments |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Browser and server | Publishable, safe for clients |
| `BUCKET_NAME`, `BUCKET_REGION` | Server only | Set by the Amplify S3 integration `assets` |
| `BEDROCK_REGION` | Server only | Set by the Amplify Bedrock integration `ai` |
| `AI_MODEL_IDS` | Server only, optional | Comma-separated Amazon Nova model ids, first is tried first |

</details>

<details>
<summary><b>Cloud setup</b></summary>

1. Create a private bucket (block public access, deny non-TLS, CORS for GET/HEAD/POST from your app origins), tagged `project=universal-portfolio`.
2. `aws amplifygen3 integration connect s3 --name assets --id <bucket> --env preview --env production`
3. `aws amplifygen3 deploy` (preview). Production: `aws amplifygen3 deploy -e production`.

</details>

<details>
<summary><b>Tests</b></summary>

```bash
npm test
node tests/e2e/guest-flow.cjs <base-url> <screenshot-dir>
node tests/e2e/tools-flow.cjs <base-url>
node tests/e2e/owner-flow.cjs <base-url> <screenshot-dir>
node tests/e2e/ai-flow.cjs <base-url> <screenshot-dir> [résumé files]
node tests/e2e/pdf-upload.cjs <base-url> [your.pdf ...]
node tests/e2e/explode-flow.cjs <base-url> <screenshot-dir>
```

Run the Playwright scripts with `NODE_PATH` pointing at a Playwright install. `owner-flow.cjs` creates two `@example.com` test users on the target backend; delete them afterwards with `aws amplifygen3 backend user delete`. Run it against `preview`, not production.

</details>

<details>
<summary><b>Troubleshooting</b></summary>

| Problem | Fix |
|---|---|
| Sign-in fails with "Failed to fetch" locally | The dev server origin must be in `backend.auth.trustedOrigins` (`http://localhost:3000` is listed for preview) |
| Upload fails at the S3 step | Check the bucket CORS allows your origin and `POST` |
| PDF preview blank | `public/pdf.worker.min.mjs` or `public/pdfjs/` missing: run `npm run dev` or `npm run build`, which copy them. Large drawing pages take a few seconds; a "Rendering page" badge shows meanwhile |
| `WebAssembly.instantiate` CSP error | Keep `'wasm-unsafe-eval'` in `script-src` in `next.config.ts` |

</details>

---

<div align="center">

<img src="public/brand/prism-mark.png" width="40" alt="Prism mark" />

MIT License · Prism, built by DeadCode Labs

</div>
