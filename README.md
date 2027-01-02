<div align="center">

<img src="public/brand/prism-mark.png" width="72" alt="Prism mark" />

### Prism · a universal no-code portfolio platform

**Your work has a spectrum. Let it show.**

One identity. Your complete professional spectrum.

Prism brings the work, credentials and accomplishments of people in any profession together into one interactive professional identity, with no code. A developer shows repositories, a mechanical engineer shows a CAD assembly visitors can rotate and pull apart, a teacher shows lessons and a researcher shows papers; Prism Templates decide what to show, themes decide how it looks, and switching either never loses content.

Built by **DeadCode Labs** for WeMakeDevs Winter Hacks 2026

![Prism Templates](https://img.shields.io/badge/Prism_Templates-8-7c5cff?style=for-the-badge) ![Themes](https://img.shields.io/badge/themes-4_%C3%97_light%2Fdark-3b82f6?style=for-the-badge) ![Facets](https://img.shields.io/badge/facet_types-19-14b8c6?style=for-the-badge) ![Season](https://img.shields.io/badge/new-Winter_Wrap_2026-f2a93b?style=for-the-badge)

![Next.js](https://img.shields.io/badge/Next.js_16-000?style=flat-square&logo=nextdotjs) ![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white) ![Amazon DynamoDB](https://img.shields.io/badge/Amazon_DynamoDB-4053d6?style=flat-square&logo=amazondynamodb&logoColor=white) ![Amazon S3](https://img.shields.io/badge/Amazon_S3-569a31?style=flat-square&logo=amazons3&logoColor=white) ![Tailwind](https://img.shields.io/badge/Tailwind_4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white) ![three.js](https://img.shields.io/badge/three.js-000?style=flat-square&logo=threedotjs)

[Run it](#-run-it) · [Modes](#-who-it-is-for) · [Features](#-what-prism-does) · [Architecture](#%EF%B8%8F-architecture) · [Tech stack](#-tech-stack) · [Future scope](#-future-scope) · [Team](#-meet-the-developers) · [For developers](#%EF%B8%8F-for-developers)

![Prism landing page](docs/images/landing.png)

</div>

---

## 🚀 Run it

Requirements: Node.js 22.12+, npm, and an AWS account. Accounts, drafts and published pages are stored in DynamoDB, uploads in S3, and Prism AI uses Amazon Bedrock.

```bash
git clone <this-repo-url> universal-portfolio
cd universal-portfolio
npm ci
aws configure --profile prism-deploy      # an IAM user with DynamoDB and S3 access; type the keys here, never commit them
# create .env.local with AWS_PROFILE=prism-deploy and AWS_REGION=us-east-1 (see Configuration below)
npm run dynamodb:setup                    # creates the prism-* tables; safe to run again
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Copies the PDF.js worker into `public/`, starts Next.js on http://localhost:3000 |
| `npm run build` | Production build |
| `npm test` | Vitest unit tests: presets, schema validation, theme independence, upload rules, file signatures |
| `npm run typecheck` · `npm run lint` | TypeScript and ESLint |
| `npm run samples` | Regenerates the demo files in `public/samples` (GLB, STL, PDFs, SVGs) |
| `npm run dynamodb:setup` | Creates the `prism-*` DynamoDB tables in your AWS account. Reads `AWS_PROFILE` from `.env.local`; safe to run again |
| `npm run skills:build` · `skills:check` · `skills:validate` · `skills:bench` | Build, verify, validate and measure the skill engine (see `skills/README.md`). `skills:check` fails when a generated file is out of date and runs before `npm run build` |
| `./scripts/aws-teardown.ps1` | For the earlier Amplify deployment only. It does not know about the DynamoDB tables |

The guest editor and the example pages work without any keys. Sign-up, sign-in, cloud drafts and publishing need AWS credentials that can use the `prism-*` DynamoDB tables (`AWS_PROFILE` in `.env.local`). Uploads also need the S3 bucket, and Prism AI needs Bedrock access.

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

<sub>`src/lib/portfolios.ts` · `src/lib/server/auth/` · `src/lib/server/data/` · `src/app/api/auth/*` · `src/app/api/portfolios/*` · `src/app/p/[slug]/page.tsx` · `src/app/api/assets/*`</sub>

| Step | Mechanism |
|---|---|
| Sign up / sign in | Email and password, with no email step to confirm an account. Passwords are hashed with scrypt and stored in the `prism-users` table. A session is a random token in an HttpOnly cookie, stored only as its SHA-256 in `prism-sessions`. Sign-in attempts are rate limited per email and per address |
| Password reset | `src/app/api/auth/forgot` · `src/app/api/auth/reset` · `src/lib/server/auth/reset.ts` · `src/lib/server/mail.ts` | "Forgot password?" on the sign-in page sends a link that works once for an hour. The link holds a random token after `#` (so it never reaches a server log), and only its SHA-256 is stored. The answer is the same whether or not the address has an account, requests are rate limited, and a reset signs the account out everywhere. Mail goes through Amazon SES (see Configuration). In development with no `MAIL_FROM`, the email is written to the git-ignored `.dev-mail-outbox.jsonl` and the server console |
| First address | `src/lib/slug.ts` · `src/lib/server/data/portfolios.ts` · `src/components/editor/address-dialog.tsx` | A new portfolio gets an address made from the person's name, so nobody picks one before they have seen anything. The pencil next to `/p/<address>` in the editor changes it, the first publish asks to confirm it, and a published page moves with its address in one transaction |
| Your details | `src/components/ai/your-details.tsx` · `src/lib/profile-links.ts` | The Prism AI start screen has a card for email, GitHub username and LinkedIn address. It saves straight to the profile with no model call, imports public GitHub repositories, and a GitHub import anywhere also adds the GitHub link to the profile |
| Drafts | `prism-portfolios`, keyed by owner id and portfolio id. Every route checks the session user before it reads or writes a row |
| Publish | The validated draft is copied into the public snapshot kept with its address in `prism-slugs`. Anyone may read a snapshot, only the owner may change it |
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
| History | `src/lib/server/data/conversations.ts` | One item per portfolio in `prism-ai-conversations`, keyed by owner id and portfolio id. Only the newest 60 messages are kept, trimmed to fit a DynamoDB item |
| Regenerate | `src/lib/ai/section-skills.ts` · `src/lib/ai/regenerate.ts` · `src/lib/server/ai/regenerate.ts` · `src/components/editor/section-frame.tsx` | Each section of the editor preview sits in a rounded box with a Regenerate button. It opens a panel for your own details, a tone and a length, and Amazon Nova Pro rewords the section, writes a first version from your details, or adds new entries. One skill per section type defines the template and what may be written. A number, name, tool or praise word that is not in your portfolio or your details is refused, links and files are never written, and each change is one undo step |
| Skill engine | `skills/` · `src/lib/skills/` · `src/lib/quality/` · `scripts/build-skills.mjs` | 80 validated skills (20 sections with 60 layouts, 15 design directions, 15 professions, 10 foundations, 10 motion presets, 10 quality skills) compiled into generated files, so a request loads only the skills it needs and a deployed server reads no skill file. A deterministic design director plans a whole portfolio in code; only a wish it cannot read makes one small AI request. Layouts are stored in the optional `design.variant`, directions in `theme.direction`; without them a portfolio looks exactly as before. Architecture, how to add a skill or a layout, token results and limits: `skills/README.md` |
| Section design | `src/lib/design.ts` · `src/lib/ai/design-plan.ts` · `src/components/editor/design-controls.tsx` · `src/lib/server/ai/regenerate.ts` | Every section can carry an optional design: background (plain, soft tint, accent colour or contrast band), alignment, spacing, button style and shape, card size and one button to your own email or a profile link. Edit it by hand under Design in the facet editor, or tick Design in the Regenerate panel and Amazon Nova Pro picks from those fixed options. The model never writes colours or links. Code keeps at most two strong bands per page, none next to each other, never two soft tints in a row, and a button only where your profile has a target. Colours come from the theme, and a test checks the text contrast of every theme, mode, accent and background. Progress steps and a Cancel button show while it works. A portfolio with no design looks exactly as before |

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
  B[Browser editor] -->|fetch + session cookie| API[Next.js route handlers]
  API -->|owner checks| PG[(DynamoDB<br/>prism-portfolios: owner only)]
  API -->|publish| SNAP[(DynamoDB<br/>prism-slugs: public snapshot)]
  B -->|presigned POST| S3[(S3 private bucket<br/>u/userId/uuid.ext)]
  B -->|presign / confirm| API
  API -->|HeadObject + signature check| S3
  PUB[/p/slug server render/] -->|server read| SNAP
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
  U[Visitor or owner] --> APP[Next.js app<br/>server-rendered pages and API routes]
  APP --> DB[(Amazon DynamoDB<br/>accounts, sessions, portfolios)]
  APP --> BR[Amazon Bedrock<br/>Prism AI]
  APP --> S3[(Amazon S3 assets bucket)]
  U -->|direct upload / download| S3
  U -->|repo import| GH[GitHub public API]
  classDef aws fill:#2a2350,color:#fff,stroke:#7c5cff
  classDef ext fill:#eef6ff,color:#1e2a4a,stroke:#14b8c6
  class APP,DB,BR,S3 aws
  class U,GH ext
```

### How the processes talk to each other

| Link | Mechanism |
|---|---|
| Browser → API routes | JSON over `fetch` with the session cookie. The server checks the session and the owner on every call |
| Browser → S3 | Presigned POST (upload) and signed GET URLs (read); bucket blocks all public access and plain HTTP |
| Route handlers → session | The `prism_session` cookie is looked up in DynamoDB by the SHA-256 of its token |
| Route handlers → S3 | AWS SDK v3 with the server's own credentials: `AWS_PROFILE` in development, an IAM role when deployed |
| Public page → DynamoDB | A server-side read of one published snapshot by address. Drafts are never read |

---

## 🧰 Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui (Base UI), lucide icons |
| Editor | dnd-kit (pointer + keyboard sorting), Zod 4 |
| Media | three.js (GLTFLoader with Draco and Meshopt for GLB, STLLoader for STL), PDF.js, Recharts |
| Hosting | Not fixed. `amplify.jsonc` still holds the earlier Amplify Gen 3 setup, including a backend block the app no longer uses |
| Auth and data | Email and password login written for this app, with Amazon DynamoDB tables (`prism-*`) |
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
| Email | Password reset is built (Amazon SES). There is still no email verification at sign-up | Verify the address when an account is created | Stop typo and throwaway accounts |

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
| 🌐 Network | Needs DynamoDB and S3. The guest editor and examples run without AWS; GitHub import calls api.github.com from the browser |
| 🔒 Data access | Every route checks the session and the owner. A portfolio is keyed by its owner, so another account cannot reach it. Snapshots are public only after Publish. Checked by `tests/e2e/dynamodb-flow.mjs` with two accounts |
| 📁 Uploads | Type and size enforced by S3 policy, file signature checked on the server, private bucket, signed URLs only |
| 🧯 Destructive actions | Deleting a section or portfolio and unpublishing all ask first. The DynamoDB tables have deletion protection on |
| 🔑 Secrets | `.env*` is git-ignored and holds a profile name, never keys. Passwords are stored only as scrypt hashes and session tokens only as SHA-256 hashes |
| 🧪 Headers | CSP, HSTS, X-Frame-Options DENY, nosniff, referrer and permissions policies |
| 🤖 Prism AI | Résumé text is treated as untrusted data and is never stored in the portfolio; answers are checked against what the user shared; per-user limits of 20 turns per 10 minutes and 150 per day (kept in server memory, so approximate across instances) |
| AI routes (Phase 5) | Every AI route checks the request origin, the session, a size cap and the request schema. A person may have two AI requests running at once, and a provider call is cut off after 20 to 75 seconds depending on the route. Text from résumés, data files and imports is fenced and cannot close its own fence. Usage records hold counts and failure kinds, never text. Details in `skills/README.md` |
| ⚠️ Known limitations | There is no email verification at sign-up, and password reset needs `MAIL_FROM` and `APP_URL` (an SES sender) before it works in production. Removed uploads are not deleted from S3 |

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
| `migrations/` | The earlier Postgres schema with RLS policies. Unused since the move to DynamoDB; the tables are created by `scripts/dynamodb-setup.mjs` |
| `scripts/` | Sample generator, PDF.js asset copy, AWS teardown |
| `tests/` | Vitest unit tests and Playwright end-to-end scripts |
| `docs/` | Requirements, design, claims ledger, submission write-up |

</details>

<details>
<summary><b>Prerequisites</b></summary>

Node.js 22.12 or later, npm, AWS CLI v2 (for `aws configure`). Playwright with Chromium for the end-to-end scripts.

</details>

<details>
<summary><b>Configuration</b></summary>

Copy `.env.example` to `.env.local`; it lists every variable with its default.
```bash
AWS_PROFILE=prism-deploy
AWS_REGION=us-east-1
BUCKET_NAME=universal-portfolio-assets-<account-id>
BUCKET_REGION=us-east-1
```

| Variable | Used by | Notes |
|---|---|---|
| `AWS_PROFILE` | Server only, development | A named profile from `~/.aws/credentials`. Never put keys in `.env.local`. A deployed server uses its IAM role |
| `AWS_REGION`, `DYNAMODB_REGION` | Server only | Region of the tables. Default `us-east-1` |
| `DYNAMODB_TABLE_PREFIX` | Server only, optional | Default `prism-`. Must match the tables `npm run dynamodb:setup` made |
| `BUCKET_NAME`, `BUCKET_REGION` | Server only | Your private S3 uploads bucket |
| `MAIL_FROM` | Server only, needed for password reset in production | A sender verified in Amazon SES, for example `Prism <no-reply@example.com>`. The server's role needs `ses:SendEmail` on it |
| `APP_URL` | Server only, needed for password reset in production | The public address of the site, for example `https://prism.example.com`. Reset links are built from it, never from the request's Host header |
| `MAIL_REGION` | Server only, optional | SES region. Defaults to `AWS_REGION` |
| `BEDROCK_REGION` | Server only, optional | Defaults to `AWS_REGION` |
| `AI_MODEL_IDS` | Server only, optional | Comma-separated Amazon Nova model ids for chat, first is tried first |
| `AI_REGENERATE_MODEL_ID` | Server only, optional | Amazon Nova model for Regenerate and the whole-page design planner. Default `us.amazon.nova-pro-v1:0` |
| `AI_SKILLS` | Server only, optional | `off` sends the complete chat prompt and skips layout skills in design requests |
| `DEV_MAIL_OUTBOX` | Server only, development | File that password-reset emails are written to when nothing is sent |

</details>

<details>
<summary><b>Cloud setup</b></summary>

1. Create a private bucket (block public access, deny non-TLS, CORS for GET/HEAD/POST from your app origins), tagged `project=universal-portfolio`.
2. Put the bucket name in `BUCKET_NAME` and its region in `BUCKET_REGION`: in `.env.local` while developing, in the host's environment variables when deployed.
3. Run `npm run dynamodb:setup` to create the DynamoDB tables.

</details>

<details>
<summary><b>Production build</b></summary>

```bash
npm run build    # checks the generated skill files, copies the PDF worker, builds with Turbopack
npm start        # serves the build on port 3000
```
The build needs no network. The server needs the variables above and AWS access to DynamoDB, S3 and Bedrock; it reads nothing from `skills/` at run time. Published pages download about 200 KB of JavaScript (Next.js itself is most of it); the 3D viewer, PDF reader and chart load only on pages that have one.
</details>

<details>
<summary><b>Tests</b></summary>

```bash
npm test
node tests/e2e/guest-flow.cjs <base-url> <screenshot-dir>
node tests/e2e/tools-flow.cjs <base-url>
node tests/e2e/owner-flow.cjs <base-url> <screenshot-dir>
node --env-file-if-exists=.env.local tests/e2e/dynamodb-flow.mjs <base-url>
node --env-file-if-exists=.env.local tests/e2e/uploads-flow.mjs <base-url>
node --env-file-if-exists=.env.local tests/e2e/onboarding-flow.mjs <base-url>
node tests/e2e/ai-flow.cjs <base-url> <screenshot-dir> [résumé files]
node tests/e2e/pdf-upload.cjs <base-url> [your.pdf ...]
node tests/e2e/explode-flow.cjs <base-url> <screenshot-dir>
```

Run the Playwright scripts with `NODE_PATH` pointing at a Playwright install. `owner-flow.cjs`, `ai-flow.cjs` and `pdf-upload.cjs` sign up `@example.com` test users through the UI; delete those rows from the `prism-users` table afterwards. `dynamodb-flow.mjs`, `uploads-flow.mjs` and `onboarding-flow.mjs` need no browser: they call the API and the tables directly, and remove everything they create. `onboarding-flow.mjs` tests password reset through the development outbox, so run it against `npm run dev` from the repository root with `MAIL_FROM` unset.

</details>

<details>
<summary><b>Troubleshooting</b></summary>

| Problem | Fix |
|---|---|
| Sign-up or sign-in says the service is unavailable | The server could not use DynamoDB. Check `AWS_PROFILE` in `.env.local`, restart `npm run dev`, and run `npm run dynamodb:setup` |
| Upload fails at the S3 step | Check the bucket CORS allows your origin and `POST` |
| PDF preview blank | `public/pdf.worker.min.mjs` or `public/pdfjs/` missing: run `npm run dev` or `npm run build`, which copy them. Large drawing pages take a few seconds; a "Rendering page" badge shows meanwhile |
| `WebAssembly.instantiate` CSP error | Keep `'wasm-unsafe-eval'` in `script-src` in `next.config.ts` |

</details>

---

<div align="center">

<img src="public/brand/prism-mark.png" width="40" alt="Prism mark" />

MIT License · Prism, built by DeadCode Labs

</div>
