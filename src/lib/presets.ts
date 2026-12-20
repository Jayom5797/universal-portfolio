import { createBlock } from "@/lib/doc";
import { type AssetRef, type PortfolioDoc, type Profile, SCHEMA_VERSION, type ThemeSettings } from "@/lib/schema";

/**
 * A profession preset seeds a portfolio: which sections, in which order, and a suggested theme.
 * It never restricts what can be added later. Demo content is fictional and flagged with isDemo.
 */
export interface Preset {
  id: string;
  name: string;
  audience: string;
  signature: string;
  theme: ThemeSettings;
  /** Section types in order, with optional title overrides. */
  sections: { type: string; title?: string }[];
  demo: { profile: Profile; data: Record<string, unknown>[] };
  seasonal?: boolean;
}

const sample = (file: string, mime: string, name?: string): AssetRef => ({ key: `samples/${file}`, mime, name: name ?? file, size: 0 });
const svg = (file: string) => sample(file, "image/svg+xml");
const pdf = (file: string, name: string) => sample(file, "application/pdf", name);

const profile = (p: Partial<Profile>): Profile => ({ name: "", headline: "", bio: "", location: "", email: "", avatar: null, links: [], ...p });

export const presets: Preset[] = [
  {
    id: "developer",
    name: "Developer / Engineer",
    audience: "Software engineers, students and technical professionals",
    signature: "GitHub repository import and live project cards",
    theme: { id: "minimal", mode: "light", accent: "blue" },
    sections: [{ type: "hero" }, { type: "skills" }, { type: "repos" }, { type: "projects", title: "Featured projects" }, { type: "experience" }, { type: "achievements" }, { type: "contact" }],
    demo: {
      profile: profile({
        name: "Aarav Mehta (demo)", headline: "Full-stack developer · TypeScript, Go and AWS", location: "Pune, India", email: "aarav.demo@example.com",
        bio: "Final-year CS student who likes building small, fast tools. I ship web apps end to end, from the database schema to the deploy pipeline.",
        avatar: svg("avatar-dev.svg"),
        links: [{ label: "GitHub", url: "https://github.com/" }, { label: "LinkedIn", url: "https://www.linkedin.com/" }],
      }),
      data: [
        { layout: "split", ctaLabel: "Email me", ctaUrl: "mailto:aarav.demo@example.com" },
        { groups: [{ name: "Languages", items: ["TypeScript", "Go", "Python", "SQL"] }, { name: "Frameworks", items: ["Next.js", "React", "Node.js"] }, { name: "Cloud & tools", items: ["AWS Amplify", "S3", "PostgreSQL", "Docker"] }] },
        { username: "", items: [
          { name: "queue-lite", description: "A tiny durable job queue on Postgres with retries and dead-lettering.", language: "Go", stars: 0, url: "https://github.com/" },
          { name: "md-slides", description: "Turn a Markdown file into a keyboard-driven slide deck.", language: "TypeScript", stars: 0, url: "https://github.com/" },
          { name: "campus-bus", description: "Live campus shuttle times from a shared Google Sheet.", language: "TypeScript", stars: 0, url: "https://github.com/" },
        ] },
        { items: [
          { title: "Hostel mess feedback app", summary: "A mobile-first web app students use to rate meals; the mess committee sees weekly trends.", role: "Solo developer", methods: ["Next.js", "PostgreSQL", "Recharts"], outcome: "Sample outcome text: describe your measured result here.", image: svg("project-mess.svg"), url: "https://example.com", repoUrl: "https://github.com/" },
          { title: "Lab equipment booking", summary: "Replaced a paper register with a booking calendar and email reminders.", role: "Backend lead, team of 3", methods: ["Go", "AWS Lambda", "DynamoDB"], outcome: "Sample outcome text.", image: svg("project-lab.svg"), url: "", repoUrl: "https://github.com/" },
        ] },
        { items: [{ role: "Software engineering intern", org: "Example Fintech (demo)", start: "May 2026", end: "Jul 2026", summary: "Built internal dashboards and an audit-log service." }] },
        { items: [{ title: "AWS Certified Cloud Practitioner", kind: "certification", issuer: "Amazon Web Services", date: "2026", url: "" }, { title: "Smart India Hackathon finalist", kind: "award", issuer: "Example (demo)", date: "2025", url: "" }] },
        { message: "Looking for SDE internships for summer 2027.", showEmail: true },
      ],
    },
  },
  {
    id: "mechanical",
    name: "Mechanical / CAD Engineer",
    audience: "Mechanical, manufacturing, production, plant, industrial and product engineers",
    signature: "Interactive GLB / STL models with project context",
    theme: { id: "technical", mode: "light", accent: "orange" },
    sections: [{ type: "hero" }, { type: "model3d", title: "Featured model" }, { type: "gallery", title: "CAD gallery" }, { type: "caseStudy", title: "Case study" }, { type: "model3d", title: "Bracket model (STL)" }, { type: "document", title: "Drawing" }, { type: "skills", title: "Technical skills" }, { type: "experience" }, { type: "contact" }],
    demo: {
      profile: profile({
        name: "Ishita Rao (demo)", headline: "Mechanical design engineer · gearboxes, fixtures and DFM", location: "Bengaluru, India", email: "ishita.demo@example.com",
        bio: "I design compact power-transmission parts and the fixtures that make them. Rotate the models below to see the actual geometry.",
        avatar: svg("avatar-mech.svg"), links: [{ label: "LinkedIn", url: "https://www.linkedin.com/" }],
      }),
      data: [
        { layout: "split", ctaLabel: "Request CAD files", ctaUrl: "mailto:ishita.demo@example.com" },
        { model: sample("gear-assembly.glb", "model/gltf-binary", "gear-assembly.glb"), poster: null, caption: "Two-stage spur gear set on a base plate (sample model generated for this demo). Drag to rotate, scroll to zoom.", color: "", autoRotate: true,
          specs: [{ label: "Stages", value: "2 (spur)" }, { label: "Format", value: "GLB" }, { label: "Units", value: "mm" }] },
        { columns: "3", items: [{ image: svg("cad-bracket.svg"), caption: "Bracket, front view" }, { image: svg("cad-fixture.svg"), caption: "Drill fixture layout" }, { image: svg("cad-section.svg"), caption: "Shaft section" }] },
        { heading: "Mounting bracket redesign", context: "A cast bracket was heavy and hard to machine. The brief was to cut weight without losing stiffness.", role: "Design and FEA",
          approach: "Re-modelled the bracket with ribs and a lighter web, then compared static deflection in FEA across three variants.", outcome: "Sample outcome text: state your measured weight and deflection numbers here.",
          tools: ["SolidWorks", "ANSYS", "GD&T"], image: svg("cad-bracket.svg"), facts: [{ label: "Material", value: "6061-T6 aluminium" }, { label: "Process", value: "CNC milling" }, { label: "Model", value: "bracket.stl (below)" }] },
        { model: sample("bracket.stl", "model/stl", "bracket.stl"), poster: svg("cad-bracket.svg"), caption: "The redesigned L-bracket with its stiffening rib, as an STL export (sample geometry generated for this demo).", color: "#c9cdd3", autoRotate: false, specs: [{ label: "Envelope", value: "80 × 60 × 40 mm" }, { label: "Format", value: "STL (binary)" }] },
        { file: pdf("drawing-sample.pdf", "Bracket drawing (sample).pdf"), description: "General arrangement drawing (sample PDF generated for this demo).", allowDownload: true },
        { groups: [{ name: "CAD / CAE", items: ["SolidWorks", "Fusion 360", "ANSYS Mechanical"] }, { name: "Manufacturing", items: ["CNC", "Sheet metal", "3D printing", "GD&T"] }] },
        { items: [{ role: "Design trainee", org: "Example Gears Pvt Ltd (demo)", start: "2025", end: "Present", summary: "Fixture design and drawing release." }] },
        { message: "Open to product design roles.", showEmail: true },
      ],
    },
  },
  {
    id: "architecture",
    name: "Architecture / Civil",
    audience: "Architects and civil engineers",
    signature: "Render galleries, plan documents and optional 3D",
    theme: { id: "showcase", mode: "light", accent: "slate" },
    sections: [{ type: "hero" }, { type: "caseStudy", title: "Featured project" }, { type: "gallery", title: "Renders" }, { type: "document", title: "Plans" }, { type: "model3d", title: "Massing model" }, { type: "education", title: "Qualifications" }, { type: "contact" }],
    demo: {
      profile: profile({ name: "Kabir Sen (demo)", headline: "Architect · low-energy housing", location: "Ahmedabad, India", email: "kabir.demo@example.com", bio: "I design homes that stay cool without air conditioning.", avatar: svg("avatar-arch.svg") }),
      data: [
        { layout: "center", ctaLabel: "Discuss a project", ctaUrl: "mailto:kabir.demo@example.com" },
        { heading: "Courtyard house, sample project", context: "A three-bedroom house on a narrow plot.", role: "Lead architect", approach: "A central courtyard and jaali screens drive cross-ventilation.", outcome: "Sample outcome text.", tools: ["Revit", "Rhino", "Enscape"], image: svg("arch-render-1.svg"), facts: [{ label: "Site", value: "Sample plot" }, { label: "Status", value: "Concept" }] },
        { columns: "2", items: [{ image: svg("arch-render-1.svg"), caption: "Street view" }, { image: svg("arch-render-2.svg"), caption: "Courtyard" }] },
        { file: pdf("plan-sample.pdf", "Ground floor plan (sample).pdf"), description: "Ground floor plan (sample PDF).", allowDownload: true },
        { model: sample("bracket.stl", "model/stl", "massing.stl"), poster: null, caption: "Sample STL used as a placeholder massing model.", color: "#b8b2a7", autoRotate: false, specs: [] },
        { items: [{ degree: "B.Arch", institution: "Example School of Architecture (demo)", start: "2019", end: "2024", notes: "" }] },
        { message: "Available for residential commissions.", showEmail: true },
      ],
    },
  },
  {
    id: "research",
    name: "Research / Academic",
    audience: "Researchers and students",
    signature: "Publication entries with DOI links and research PDFs",
    theme: { id: "editorial", mode: "light", accent: "violet" },
    sections: [{ type: "hero" }, { type: "about", title: "Research interests" }, { type: "publications" }, { type: "projects", title: "Research projects" }, { type: "document", title: "Selected paper" }, { type: "education" }, { type: "achievements", title: "Grants & awards" }, { type: "contact" }],
    demo: {
      profile: profile({ name: "Dr. Meera Iyer (demo)", headline: "Postdoctoral researcher · computational biology", location: "Hyderabad, India", email: "meera.demo@example.com", bio: "I build models of gene regulation from single-cell data.", avatar: svg("avatar-research.svg") }),
      data: [
        { layout: "split", ctaLabel: "Collaborate", ctaUrl: "mailto:meera.demo@example.com" },
        { body: "Gene regulatory networks, single-cell transcriptomics and interpretable machine learning for biology." },
        { items: [{ title: "Sample paper title: inferring regulatory networks from sparse data", authors: "M. Iyer, A. Coauthor", venue: "Sample Journal (demo entry)", year: "2026", doi: "", url: "", summary: "Demo entry. Replace it with a real publication and its DOI." }] },
        { items: [{ title: "Cell-state atlas", summary: "An open atlas of cell states across tissues.", role: "Lead analyst", methods: ["Python", "Scanpy"], outcome: "", image: null, url: "", repoUrl: "" }] },
        { file: pdf("paper-sample.pdf", "Sample paper.pdf"), description: "Sample PDF generated for this demo.", allowDownload: true },
        { items: [{ degree: "PhD, Bioinformatics", institution: "Example Institute (demo)", start: "2020", end: "2025", notes: "" }] },
        { items: [{ title: "Sample travel grant", kind: "award", issuer: "Example Society (demo)", date: "2025", url: "" }] },
        { message: "Happy to talk about collaborations.", showEmail: true },
      ],
    },
  },
  {
    id: "teaching",
    name: "Teaching / Education",
    audience: "Teachers, lecturers and tutors",
    signature: "Lesson resources with PDF previews",
    theme: { id: "minimal", mode: "light", accent: "teal" },
    sections: [{ type: "hero" }, { type: "skills", title: "Subjects" }, { type: "resources", title: "Sample lessons" }, { type: "document", title: "Lesson plan" }, { type: "experience" }, { type: "testimonials" }, { type: "contact" }],
    demo: {
      profile: profile({ name: "Rohan Das (demo)", headline: "Physics teacher · grades 9 to 12", location: "Kolkata, India", email: "rohan.demo@example.com", bio: "I teach physics through experiments students can run at home.", avatar: svg("avatar-teach.svg") }),
      data: [
        { layout: "split", ctaLabel: "Book a demo class", ctaUrl: "mailto:rohan.demo@example.com" },
        { groups: [{ name: "Subjects", items: ["Physics", "Mathematics"] }, { name: "Boards", items: ["CBSE", "ICSE"] }] },
        { items: [{ title: "Pendulums and timekeeping", audience: "Grade 9", description: "Measure g with a phone stopwatch and a string.", file: pdf("lesson-sample.pdf", "Pendulum lesson (sample).pdf"), url: "" }, { title: "Why the sky is blue", audience: "Grade 11", description: "Scattering with a torch and a glass of milky water.", file: null, url: "" }] },
        { file: pdf("lesson-sample.pdf", "Pendulum lesson (sample).pdf"), description: "Full lesson plan (sample PDF).", allowDownload: true },
        { items: [{ role: "Physics teacher", org: "Example Public School (demo)", start: "2021", end: "Present", summary: "" }] },
        { items: [{ quote: "Sample testimonial text. Replace with a real quote you have permission to publish.", author: "Parent (demo)", role: "" }] },
        { message: "Taking online tuition batches.", showEmail: true },
      ],
    },
  },
  {
    id: "finance",
    name: "Finance / Analytics",
    audience: "Finance, business and data professionals",
    signature: "KPI cards, charts and report previews",
    theme: { id: "technical", mode: "dark", accent: "teal" },
    sections: [{ type: "hero" }, { type: "skills", title: "Expertise" }, { type: "chart", title: "Key numbers" }, { type: "caseStudy", title: "Analytical case study" }, { type: "document", title: "Report" }, { type: "achievements", title: "Credentials" }, { type: "contact" }],
    demo: {
      profile: profile({ name: "Neha Kapoor (demo)", headline: "Financial analyst · FP&A and dashboards", location: "Mumbai, India", email: "neha.demo@example.com", bio: "I turn monthly numbers into decisions.", avatar: svg("avatar-fin.svg") }),
      data: [
        { layout: "split", ctaLabel: "Contact", ctaUrl: "mailto:neha.demo@example.com" },
        { groups: [{ name: "Analysis", items: ["Forecasting", "Variance analysis", "Unit economics"] }, { name: "Tools", items: ["Excel", "SQL", "Power BI", "Python"] }] },
        { kpis: [{ label: "Sample KPI", value: "12", note: "Demo value" }, { label: "Sample KPI", value: "3.4x", note: "Demo value" }], chartType: "bar", chartTitle: "Sample monthly series (demo data)", unit: "units",
          points: [{ label: "Jan", value: 42 }, { label: "Feb", value: 48 }, { label: "Mar", value: 45 }, { label: "Apr", value: 57 }, { label: "May", value: 61 }, { label: "Jun", value: 66 }], source: "Fictional numbers for the demo." },
        { heading: "Working-capital review (sample)", context: "A demo case study.", role: "Analyst", approach: "Cohort analysis of receivables.", outcome: "Sample outcome text.", tools: ["SQL", "Power BI"], image: null, facts: [] },
        { file: pdf("report-sample.pdf", "Quarterly report (sample).pdf"), description: "Sample report PDF.", allowDownload: true },
        { items: [{ title: "CFA Level I (sample entry)", kind: "certification", issuer: "CFA Institute", date: "2025", url: "" }] },
        { message: "Open to FP&A roles.", showEmail: true },
      ],
    },
  },
  {
    id: "winter-wrap",
    name: "Winter Wrap · My 2026",
    audience: "Anyone closing out the year: students before winter placements, freelancers, makers",
    signature: "A shareable year-in-review: highlights, numbers by month, what's next",
    seasonal: true,
    theme: { id: "editorial", mode: "dark", accent: "blue" },
    sections: [{ type: "hero" }, { type: "text", title: "2026 in one paragraph" }, { type: "chart", title: "The year in numbers" }, { type: "projects", title: "Highlights" }, { type: "gallery", title: "Moments" }, { type: "achievements", title: "Milestones" }, { type: "text", title: "Plans for 2027" }, { type: "contact", title: "Say hello in the new year" }],
    demo: {
      profile: profile({ name: "Zoya Khan (demo)", headline: "My 2026, wrapped · design student", location: "Delhi, India", email: "zoya.demo@example.com", bio: "Everything I made this year, in one page I can share before the winter placement season.", avatar: svg("avatar-wrap.svg") }),
      data: [
        { layout: "center", ctaLabel: "Share my wrap", ctaUrl: "mailto:?subject=My%202026%20wrap" },
        { body: "Sample text: summarise your year here. What you learned, what you shipped, and what surprised you." },
        { kpis: [{ label: "Projects finished", value: "5", note: "Demo value" }, { label: "Hackathons", value: "3", note: "Demo value" }, { label: "Books read", value: "9", note: "Demo value" }], chartType: "line", chartTitle: "Hours of practice per month (demo data)", unit: "h",
          points: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((label, i) => ({ label, value: [6, 8, 7, 12, 10, 4, 9, 14, 16, 13, 18, 21][i] })), source: "Fictional numbers for the demo." },
        { items: [{ title: "Poster series (sample)", summary: "Demo highlight.", role: "Designer", methods: ["Figma"], outcome: "", image: svg("arch-render-2.svg"), url: "", repoUrl: "" }] },
        { columns: "3", items: [{ image: svg("project-mess.svg"), caption: "Sample moment" }, { image: svg("cad-fixture.svg"), caption: "Sample moment" }, { image: svg("project-lab.svg"), caption: "Sample moment" }] },
        { items: [{ title: "First internship offer (sample)", kind: "achievement", issuer: "", date: "Nov 2026", url: "" }] },
        { body: "Sample text: three things you want to do in 2027." },
        { message: "Happy holidays. Let's build something in 2027.", showEmail: true },
      ],
    },
  },
  {
    id: "blank",
    name: "Blank / General",
    audience: "Anyone, any profession",
    signature: "Start from a hero and a contact section and add any block",
    theme: { id: "minimal", mode: "light", accent: "blue" },
    sections: [{ type: "hero" }, { type: "about" }, { type: "contact" }],
    demo: { profile: profile({ name: "Your name", headline: "What you do, in one line" }), data: [{}, { body: "" }, { message: "", showEmail: true }] },
  },
];

export const presetMap: Record<string, Preset> = Object.fromEntries(presets.map((p) => [p.id, p]));

/** Builds a document from a preset. With withDemo the fictional sample content is included and the doc is flagged. */
export function docFromPreset(presetId: string, withDemo: boolean, theme?: ThemeSettings): PortfolioDoc {
  const preset = presetMap[presetId] ?? presetMap.blank;
  return {
    schemaVersion: SCHEMA_VERSION,
    presetId: preset.id,
    isDemo: withDemo && preset.id !== "blank",
    theme: theme ?? preset.theme,
    profile: withDemo ? preset.demo.profile : profile({}),
    blocks: preset.sections.map((s, i) => createBlock(s.type, s.title, withDemo ? preset.demo.data[i] : undefined)),
  };
}
