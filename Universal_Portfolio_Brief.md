# Universal Portfolio — Product & Engineering Brief

**Project:** Universal Portfolio  
**Submission target:** WeMakeDevs Winter Hack  
**Team:** DeadCode Labs  
**Status:** Product concept; implementation to begin  
**Purpose of this document:** Give Kiro a consistent product definition before requirements, design and implementation planning.

## 1. Product overview

Universal Portfolio is a multi-disciplinary, no-code platform that lets anyone create, customize, publish and maintain a professional portfolio website, regardless of their profession or technical ability.

A software developer can showcase repositories and applications; a mechanical engineer can showcase interactive CAD models; an architect can showcase renders and floor plans; a teacher can showcase lessons; a finance professional can showcase dashboards; and a researcher can showcase publications.

The user's profession should help determine **what to showcase**, not restrict what they can showcase. Their personal taste should determine **how to showcase it**.

**Core proposition:** One professional identity, any discipline, no code required.

Universal Portfolio is a portfolio-building platform, not a single portfolio website, a résumé generator, a generic link-in-bio page, or merely an AI-generated landing page.

## 2. Problem statement

Professional accomplishments are scattered across profile platforms, documents, media, work samples and specialized file formats. Existing résumé and portfolio workflows frequently require users to manually assemble those materials, use several services, or obtain web development assistance.

For example, a mechanical project engineer may already own CAD models but lack the skills to present them on an interactive website. A static résumé or a gallery of screenshots cannot communicate the same practical detail as a rotatable model with a project description.

The product should remove that presentation barrier and allow professionals to express their work in its most appropriate format.

This is the product hypothesis; we have not yet established market-wide demand or superiority over all existing portfolio builders.

## 3. The experience we are building

1. **Explore:** Visit the public landing page, browse templates, and open realistic example portfolios.
2. **Start:** Create a portfolio using a profession preset or a blank canvas. A guest demo should let visitors test the editor without signing in.
3. **Build a profile:** Add name, headline, bio, profile image, professional links, skills, education, experience, achievements, credentials and contact information.
4. **Import:** Enter information manually, import from supported public/authorized APIs, paste evidence links, or upload work samples. Imported information must be reviewable and editable.
5. **Add blocks:** Insert components relevant to the user's work: project cards, a CAD viewer, documents, charts, galleries, publications and more.
6. **Customize:** Configure section order, visibility, typography, theme, colors, layouts and content using a no-code interface. Preview desktop and mobile.
7. **Publish:** Sign in or create an account when necessary to save and publish at a unique, shareable URL (e.g. `/p/username`).
8. **Maintain:** Edit drafts, explicitly publish changes, update work samples and manage portfolio visibility.

The guest experience should be functional, not a static mockup. Guest editing can use browser-local persistence; durable server-side saving and publishing require authentication.

## 4. Template system

A template has two distinct layers:

- **Profession preset:** A recommended starting layout with an ordered collection of relevant content blocks.
- **Visual theme:** A reusable visual treatment controlling typography, colors, spacing, borders, card styles and layout variants.

These must be independent. A mechanical engineer can choose an editorial theme, a software engineer can add a 3D model, and a finance professional can use a visual gallery. Users can change themes without losing their content or being forced to recreate their profile.

### Initial profession templates (proposed for hackathon MVP)

| Template | Target user and visual direction | Suggested section order | Signature capability |
|---|---|---|---|
| Developer / Engineer | Software engineers, students and technical professionals; clean structured grid | Hero → skills → featured repositories/projects → experience → achievements → contact | GitHub repository and live project cards |
| Mechanical / CAD Engineer | Mechanical, industrial and product engineers; technical, model-first layout | Hero → interactive featured model → CAD project gallery → project case studies → technical skills → experience → contact | Rotatable GLB/STL models with project context |
| Architecture / Civil | Architects and civil engineers; spacious image-led project pages | Hero → featured project → render gallery → plans/documents → project details → qualifications → contact | Architecture imagery, plans and optional 3D models |
| Research / Academic | Researchers and students; publication-focused, readable editorial layout | Hero → research interests → publications → research projects → education → credentials → contact | Publication entries, DOI links and research PDFs |
| Teaching / Education | Teachers, lecturers and tutors; clear approachable sections | Hero → subjects/expertise → sample lessons → teaching resources → qualifications → experience → contact | Embeddable lessons, PDFs and teaching materials |
| Finance / Analytics | Finance, business and data professionals; metrics-first layout | Hero → expertise → KPIs → chart/dashboard → analytical case studies → credentials → contact | Data visualizations and report/document previews |

All templates share the same profile and block schema. Provide a **Blank / General** preset as well so users are never forced into a profession.

Build additional presets for creative design/photography, sales/management, law/consulting, healthcare, music/performing arts, sports and skilled trades after the core presets work. Healthcare and other confidential professions must only allow users to publish material they are authorized to share.

### Initial visual themes (proposed)

- **Minimal:** Neutral, generous whitespace, clear typography and uncluttered content.
- **Editorial:** Expressive headings, strong type hierarchy and story-led project pages.
- **Technical:** Precise grid, restrained accents, prominent specifications and engineering media.
- **Showcase:** Large project imagery, generous galleries and visual-first presentation.

Themes must be responsive, accessible and visually distinct, with consistent semantic colors. Dark/light variants are optional theme settings, not separate professions. Build a small number of polished themes before expanding the catalog.

## 5. Reusable portfolio blocks

The editor should expose a component registry that supports typed content, ordering, configurable settings, visibility, validation and rendering.

### Foundational blocks
- Hero/profile: image, name, title, summary, location (optional), links and calls to action.
- About, skills, experience, education and timeline.
- Projects/case studies: title, context, role, methods, outcomes, images, work samples and links.
- Certifications, awards and achievements, with optional issuer/source links.
- Contact, social links, résumé link and testimonials.
- Text, images and general link cards.

### Specialized blocks
- **3D model viewer:** Support compatible GLB and STL exports; allow rotate, zoom, reset and fullscreen where possible. Provide a thumbnail or alternative when interactive rendering is unavailable.
- **Document viewer:** Preview downloadable permitted PDFs, reports, drawings and lesson resources.
- **Charts/KPI block:** Build basic labeled charts and KPI cards from manually entered values or validated CSV/JSON data.
- **Gallery:** Image grids, project render collections and media captions.
- **External profile/repository:** Use supported GitHub metadata and user-supplied professional profile links.
- **Publication block:** Structured authors, title, year, abstract/summary, DOI or external link.
- **Video/audio block:** Safe supported embeds or permitted uploaded media; optional beyond the MVP.

Do not promise native SolidWorks, Inventor, DWG, STEP or proprietary CAD conversion in the MVP. Users can export supported 3D formats. Integrations beyond GitHub should remain optional until actual API availability and permissions are confirmed.

## 6. Core screens

- Landing page and template gallery with real sample content and a try-demo action.
- New portfolio onboarding: choose a preset, optional profession tags and theme.
- Builder: section list, selected-block configuration panel, live preview, add-block menu, device preview and publish action.
- Portfolio dashboard: create, edit, preview, publish/unpublish and manage assets.
- Public portfolio: a fast, independently shareable, responsive website with stable URL and accessible navigation.
- Authentication and account settings as needed for ownership and persistent publishing.

Builder UI must prioritize practical editing controls over decorative dashboards. Public portfolios should feel like finished independent websites, not copies of the builder UI.

## 7. Architecture principles

Design a common structured content model, rather than generating arbitrary HTML or a separate application for each profession.

Suggested entities:

- `User`: account identity and access rights.
- `Portfolio`: owner, unique slug, profile, theme, draft state, publication status and published snapshot.
- `Block`: id, type, typed data, configuration, position and visibility.
- `Template`: preset id, recommended discipline, default block types/order and suggested theme.
- `Theme`: reusable tokens and supported layout variants.
- `Asset`: owner, validated media type, size, storage location and visibility.
- `SourceReference`: origin, URL, imported timestamp and evidence/provenance state.

Rendering flow:

```
Manual inputs + authorized sources + uploaded assets
                    |
            Normalized portfolio data
                    |
       Block registry + template + theme
                    |
            Editor / live preview
                    |
        Explicit published snapshot
                    |
          Public portfolio URL
```

Keep the data model, editor and public renderer decoupled. Editor and public view should share block renderers. Theme changes must not mutate user content; profession presets should seed a portfolio rather than permanently restrict it. A versioned schema and migration strategy should allow new blocks later.

The previous concept proposed AWS Amplify Hosting, Auth/Data, S3/Amplify Storage and backend functions. That was an implementation option, not a locked requirement for Winter Hack. Kiro should inspect the repository and propose a pragmatic stack and deployment approach before committing to infrastructure. A TypeScript web application, React-compatible component registry and a real persistence/storage layer are reasonable starting points.

## 8. Integrations and trust

- GitHub: import supported public repository metadata when available, including description, languages and repository links. Handle invalid usernames, rate limits, failures and empty results.
- LinkedIn, coding profiles and academic credentials: initially support user-provided links and manual input; add actual supported integrations only where authorized.
- Publications: manual DOI/URL entries initially; optional Crossref/ORCID support.
- Credentials: distinguish self-reported content from source-linked content and genuinely verified ownership. A link is not proof of verification.
- AI is optional: later assistance can suggest sections, write draft descriptions, summarize provided content and recommend templates. It must not invent credentials, achievements or project results.

Security and privacy: protect owner-only edits, enforce unique slugs, validate uploaded content and sizes, sanitize text/URLs, ensure draft/private assets are not publicly accessible, and require explicit publishing. Do not expose sensitive employer/client/patient data.

## 9. Hackathon MVP and build priorities

**P0 — essential end-to-end flow**
- Template gallery and functional guest demo.
- Common profile schema, typed blocks, preset/theme separation.
- No-code editor with add, edit, reorder and show/hide controls.
- Responsive live preview and public portfolio renderer.
- Real authentication, persistent drafts, stable shareable URLs, publish/unpublish.
- Developer and Mechanical/CAD presets fully demonstrated.
- Working GLB/STL viewer, project cards, PDF previews, charts, galleries and profile/credential blocks as needed by the representative presets.
- Real sample portfolios with transparent demo data.

**P1 — broaden the demo once P0 is stable**
- Complete the architecture, research, teaching and finance presets using the common blocks.
- GitHub import, additional polished visual themes, asset-management improvements.
- Publish-ready metadata, mobile refinement, tests, clear onboarding, useful empty/error/loading states.

**Defer** drag-anywhere page building, native CAD conversion, automatic LinkedIn scraping, unverified credential badges, custom domains, marketplace, complex AI features, team collaboration and audience-specific access views until stable core functionality exists.

Template breadth is not a substitute for a working editor/publishing engine. Two end-to-end differentiated professions are stronger evidence than many cosmetic templates that cannot handle real work samples.

## 10. Demo and acceptance criteria

Demonstrate the complete creation process for two contrasting users:

1. A developer selects the developer preset, adds projects and links, customizes a theme, and publishes a portfolio.
2. A mechanical engineer selects the CAD preset, uploads a compatible 3D model, adds an engineering case study and publishes a portfolio whose 3D viewer supports interaction.

The judges should be able to open the demo, edit real content and understand both public portfolio formats. Each published URL should remain functional when opened independently; edits must survive reload; changing themes must preserve all content; private drafts must not become public; invalid files must produce usable validation errors; and mobile views must work without horizontal overflow.

For additional presets, verify that each discipline's signature content block is functional instead of just changing text or colors.

## 11. Instructions for Kiro

Use this brief as product context, not as a demand to generate the entire application in one pass.

First:
1. Inspect the repository and any existing implementation or assets.
2. Identify assumptions, dependencies, risky requirements and what is feasible within the hackathon.
3. Produce a staged requirements specification with user stories and testable acceptance criteria.
4. Produce the technical design for the schema, preset/theme architecture, editor, shared renderer, publishing and assets.
5. Break the implementation into tasks, prioritizing a working vertical slice (choose preset → edit → preview → publish) before expanding templates.
6. Ask for a decision only where a significant technical or product trade-off cannot reasonably be resolved from the existing repository and this brief.

Do not assume competition-specific requirements or deadlines that have not been verified. Do not produce cosmetic placeholders for features and describe them as implemented. Keep the product modular, independently testable and deployable.

## 12. Product definition in one sentence

Universal Portfolio enables anyone, from a developer to a mechanical engineer, teacher or researcher, to assemble and publish a professional website from reusable interactive blocks and discipline-aware templates, without writing code.
