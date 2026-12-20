import { z } from "zod";
import { assetRef, safeUrl } from "@/lib/schema";

/** Declarative field description. The editor builds its forms from these, so no block needs a hand-written form. */
export type Field =
  | { kind: "text" | "textarea" | "url" | "number"; name: string; label: string; placeholder?: string; help?: string }
  | { kind: "select"; name: string; label: string; options: { value: string; label: string }[] }
  | { kind: "boolean"; name: string; label: string }
  | { kind: "tags"; name: string; label: string; placeholder?: string }
  | { kind: "asset"; name: string; label: string; accept: AssetKind }
  | { kind: "list"; name: string; label: string; itemLabel: string; fields: Field[]; max: number };

export type AssetKind = "model" | "document" | "image";

export type BlockCategory = "profile" | "work" | "media" | "data" | "general";

export interface BlockDefinition {
  type: string;
  label: string;
  description: string;
  category: BlockCategory;
  defaultTitle: string;
  fields: Field[];
  schema: z.ZodType<Record<string, unknown>>;
  defaults: () => Record<string, unknown>;
}

const s = (max = 200) => z.string().max(max).default("");
const tags = z.array(z.string().max(60)).max(40).default([]);
const optAsset = assetRef.nullable().default(null);
const list = <T extends z.ZodTypeAny>(item: T, max: number) => z.array(item).max(max).default([]);

function def<T extends z.ZodObject<z.ZodRawShape>>(
  d: Omit<BlockDefinition, "schema" | "defaults"> & { schema: T },
): BlockDefinition {
  return {
    ...d,
    schema: d.schema as unknown as z.ZodType<Record<string, unknown>>,
    defaults: () => d.schema.parse({}) as Record<string, unknown>,
  };
}

export const blockDefinitions: BlockDefinition[] = [
  def({
    type: "hero",
    label: "Hero / profile",
    description: "Name, headline, photo, links and a call to action, taken from the profile.",
    category: "profile",
    defaultTitle: "",
    fields: [
      { kind: "select", name: "layout", label: "Layout", options: [{ value: "split", label: "Photo beside text" }, { value: "center", label: "Centered" }] },
      { kind: "text", name: "ctaLabel", label: "Button label", placeholder: "Get in touch" },
      { kind: "url", name: "ctaUrl", label: "Button link", placeholder: "https:// or mailto:" },
    ],
    schema: z.object({ layout: z.enum(["split", "center"]).default("split"), ctaLabel: s(40), ctaUrl: safeUrl.default("") }),
  }),
  def({
    type: "about",
    label: "About",
    description: "A longer introduction in your own words.",
    category: "profile",
    defaultTitle: "About",
    fields: [{ kind: "textarea", name: "body", label: "Text" }],
    schema: z.object({ body: s(4000) }),
  }),
  def({
    type: "skills",
    label: "Skills",
    description: "Grouped skills, tools or areas of expertise.",
    category: "profile",
    defaultTitle: "Skills",
    fields: [
      { kind: "list", name: "groups", label: "Groups", itemLabel: "Group", max: 12, fields: [
        { kind: "text", name: "name", label: "Group name", placeholder: "Languages" },
        { kind: "tags", name: "items", label: "Items (comma separated)", placeholder: "TypeScript, Go" },
      ] },
    ],
    schema: z.object({ groups: list(z.object({ name: s(60), items: tags }), 12) }),
  }),
  def({
    type: "projects",
    label: "Projects",
    description: "Project cards with role, methods, outcome, image and links.",
    category: "work",
    defaultTitle: "Projects",
    fields: [
      { kind: "list", name: "items", label: "Projects", itemLabel: "Project", max: 24, fields: [
        { kind: "text", name: "title", label: "Title" },
        { kind: "textarea", name: "summary", label: "Summary" },
        { kind: "text", name: "role", label: "Your role" },
        { kind: "tags", name: "methods", label: "Tools / methods (comma separated)" },
        { kind: "text", name: "outcome", label: "Outcome" },
        { kind: "asset", name: "image", label: "Image", accept: "image" },
        { kind: "url", name: "url", label: "Live link" },
        { kind: "url", name: "repoUrl", label: "Source link" },
      ] },
    ],
    schema: z.object({
      items: list(z.object({ title: s(120), summary: s(1200), role: s(120), methods: tags, outcome: s(400), image: optAsset, url: safeUrl.default(""), repoUrl: safeUrl.default("") }), 24),
    }),
  }),
  def({
    type: "caseStudy",
    label: "Case study",
    description: "A long-form project write-up: context, approach, result, with media.",
    category: "work",
    defaultTitle: "Case study",
    fields: [
      { kind: "text", name: "heading", label: "Project name" },
      { kind: "textarea", name: "context", label: "Context / problem" },
      { kind: "text", name: "role", label: "Your role" },
      { kind: "textarea", name: "approach", label: "Approach" },
      { kind: "textarea", name: "outcome", label: "Outcome" },
      { kind: "tags", name: "tools", label: "Tools (comma separated)" },
      { kind: "asset", name: "image", label: "Lead image", accept: "image" },
      { kind: "list", name: "facts", label: "Key facts", itemLabel: "Fact", max: 8, fields: [
        { kind: "text", name: "label", label: "Label", placeholder: "Material" },
        { kind: "text", name: "value", label: "Value", placeholder: "6061-T6 aluminium" },
      ] },
    ],
    schema: z.object({
      heading: s(120), context: s(3000), role: s(120), approach: s(3000), outcome: s(3000), tools: tags, image: optAsset,
      facts: list(z.object({ label: s(60), value: s(200) }), 8),
    }),
  }),
  def({
    type: "experience",
    label: "Experience",
    description: "Roles, organisations and dates as a timeline.",
    category: "profile",
    defaultTitle: "Experience",
    fields: [
      { kind: "list", name: "items", label: "Roles", itemLabel: "Role", max: 20, fields: [
        { kind: "text", name: "role", label: "Role" },
        { kind: "text", name: "org", label: "Organisation" },
        { kind: "text", name: "start", label: "Start", placeholder: "2023" },
        { kind: "text", name: "end", label: "End", placeholder: "Present" },
        { kind: "textarea", name: "summary", label: "What you did" },
      ] },
    ],
    schema: z.object({ items: list(z.object({ role: s(120), org: s(120), start: s(30), end: s(30), summary: s(1500) }), 20) }),
  }),
  def({
    type: "education",
    label: "Education",
    description: "Degrees, courses and institutions.",
    category: "profile",
    defaultTitle: "Education",
    fields: [
      { kind: "list", name: "items", label: "Entries", itemLabel: "Entry", max: 12, fields: [
        { kind: "text", name: "degree", label: "Degree / course" },
        { kind: "text", name: "institution", label: "Institution" },
        { kind: "text", name: "start", label: "Start" },
        { kind: "text", name: "end", label: "End" },
        { kind: "textarea", name: "notes", label: "Notes" },
      ] },
    ],
    schema: z.object({ items: list(z.object({ degree: s(160), institution: s(160), start: s(30), end: s(30), notes: s(800) }), 12) }),
  }),
  def({
    type: "achievements",
    label: "Credentials & awards",
    description: "Certifications, awards and achievements. Entries with a link are marked source-linked; others self-reported.",
    category: "profile",
    defaultTitle: "Credentials & awards",
    fields: [
      { kind: "list", name: "items", label: "Entries", itemLabel: "Entry", max: 24, fields: [
        { kind: "text", name: "title", label: "Title" },
        { kind: "select", name: "kind", label: "Type", options: [
          { value: "certification", label: "Certification" }, { value: "award", label: "Award" }, { value: "achievement", label: "Achievement" },
        ] },
        { kind: "text", name: "issuer", label: "Issuer" },
        { kind: "text", name: "date", label: "Date" },
        { kind: "url", name: "url", label: "Source link (optional)", help: "A link lets visitors check the source. It is not proof of verification." },
      ] },
    ],
    schema: z.object({
      items: list(z.object({ title: s(160), kind: z.enum(["certification", "award", "achievement"]).default("certification"), issuer: s(120), date: s(30), url: safeUrl.default("") }), 24),
    }),
  }),
  def({
    type: "repos",
    label: "GitHub repositories",
    description: "Repository cards. Import public repositories from a GitHub username, then edit.",
    category: "work",
    defaultTitle: "Repositories",
    fields: [
      { kind: "text", name: "username", label: "GitHub username" },
      { kind: "list", name: "items", label: "Repositories", itemLabel: "Repository", max: 12, fields: [
        { kind: "text", name: "name", label: "Name" },
        { kind: "textarea", name: "description", label: "Description" },
        { kind: "text", name: "language", label: "Main language" },
        { kind: "number", name: "stars", label: "Stars" },
        { kind: "url", name: "url", label: "Link" },
      ] },
    ],
    schema: z.object({
      username: s(40),
      importedAt: s(40),
      items: list(z.object({ name: s(100), description: s(400), language: s(40), stars: z.coerce.number().int().min(0).default(0), url: safeUrl.default("") }), 12),
    }),
  }),
  def({
    type: "equipment",
    label: "Machines & equipment",
    description: "Machines, instruments, tools or production lines you have run, with capacity or model and an optional photo.",
    category: "work",
    defaultTitle: "Machines & equipment",
    fields: [
      { kind: "textarea", name: "intro", label: "Intro (optional)", placeholder: "Injection moulding machines from 50T to 450T" },
      { kind: "list", name: "items", label: "Machines / equipment", itemLabel: "Machine", max: 30, fields: [
        { kind: "text", name: "name", label: "Name or brand", placeholder: "Milacron" },
        { kind: "text", name: "spec", label: "Capacity / model", placeholder: "250T" },
        { kind: "text", name: "notes", label: "What you did with it", placeholder: "Mould setting and changeovers" },
        { kind: "asset", name: "image", label: "Photo (optional)", accept: "image" },
      ] },
    ],
    schema: z.object({ intro: s(600), items: list(z.object({ name: s(100), spec: s(80), notes: s(300), image: optAsset }), 30) }),
  }),
  def({
    type: "model3d",
    label: "3D model viewer",
    description: "An interactive GLB or STL model visitors can rotate, zoom and view full screen.",
    category: "media",
    defaultTitle: "Featured model",
    fields: [
      { kind: "asset", name: "model", label: "Model file (.glb or .stl, up to 25 MB)", accept: "model" },
      { kind: "asset", name: "poster", label: "Fallback image (shown if 3D cannot load)", accept: "image" },
      { kind: "textarea", name: "caption", label: "Description" },
      { kind: "text", name: "color", label: "STL colour (hex)", placeholder: "#9aa4b2" },
      { kind: "boolean", name: "autoRotate", label: "Rotate slowly on load" },
      { kind: "list", name: "specs", label: "Specifications", itemLabel: "Spec", max: 12, fields: [
        { kind: "text", name: "label", label: "Label", placeholder: "Envelope" },
        { kind: "text", name: "value", label: "Value", placeholder: "120 × 80 × 40 mm" },
      ] },
    ],
    schema: z.object({
      model: optAsset, poster: optAsset, caption: s(1500),
      color: z.string().regex(/^(#[0-9a-fA-F]{6})?$/).default(""),
      autoRotate: z.boolean().default(true),
      specs: list(z.object({ label: s(60), value: s(120) }), 12),
    }),
  }),
  def({
    type: "gallery",
    label: "Gallery",
    description: "An image grid with captions for renders, photos or drawings.",
    category: "media",
    defaultTitle: "Gallery",
    fields: [
      { kind: "select", name: "columns", label: "Columns", options: [{ value: "2", label: "2" }, { value: "3", label: "3" }] },
      { kind: "list", name: "items", label: "Images", itemLabel: "Image", max: 30, fields: [
        { kind: "asset", name: "image", label: "Image", accept: "image" },
        { kind: "text", name: "caption", label: "Caption" },
      ] },
    ],
    schema: z.object({ columns: z.enum(["2", "3"]).default("3"), items: list(z.object({ image: optAsset, caption: s(200) }), 30) }),
  }),
  def({
    type: "document",
    label: "Document (PDF)",
    description: "A PDF preview with download: reports, drawings, lesson plans, papers.",
    category: "media",
    defaultTitle: "Document",
    fields: [
      { kind: "asset", name: "file", label: "PDF file (up to 10 MB)", accept: "document" },
      { kind: "textarea", name: "description", label: "Description" },
      { kind: "boolean", name: "allowDownload", label: "Show a download link" },
    ],
    schema: z.object({ file: optAsset, description: s(1000), allowDownload: z.boolean().default(true) }),
  }),
  def({
    type: "chart",
    label: "Chart & KPIs",
    description: "KPI cards and a bar, line or pie chart from values you enter or paste as CSV.",
    category: "data",
    defaultTitle: "Results",
    fields: [
      { kind: "list", name: "kpis", label: "KPI cards", itemLabel: "KPI", max: 6, fields: [
        { kind: "text", name: "label", label: "Label" },
        { kind: "text", name: "value", label: "Value", placeholder: "18%" },
        { kind: "text", name: "note", label: "Note / source" },
      ] },
      { kind: "select", name: "chartType", label: "Chart type", options: [{ value: "bar", label: "Bar" }, { value: "line", label: "Line" }, { value: "pie", label: "Pie" }] },
      { kind: "text", name: "chartTitle", label: "Chart title" },
      { kind: "text", name: "unit", label: "Value unit", placeholder: "₹ Cr, %, hours" },
      { kind: "list", name: "points", label: "Data points", itemLabel: "Point", max: 40, fields: [
        { kind: "text", name: "label", label: "Label" },
        { kind: "number", name: "value", label: "Value" },
      ] },
      { kind: "text", name: "source", label: "Data source / note" },
    ],
    schema: z.object({
      kpis: list(z.object({ label: s(60), value: s(30), note: s(120) }), 6),
      chartType: z.enum(["bar", "line", "pie"]).default("bar"),
      chartTitle: s(120), unit: s(20),
      points: list(z.object({ label: s(40), value: z.coerce.number().finite().default(0) }), 40),
      source: s(200),
    }),
  }),
  def({
    type: "publications",
    label: "Publications",
    description: "Papers with authors, venue, year, DOI and links.",
    category: "work",
    defaultTitle: "Publications",
    fields: [
      { kind: "list", name: "items", label: "Publications", itemLabel: "Publication", max: 40, fields: [
        { kind: "text", name: "title", label: "Title" },
        { kind: "text", name: "authors", label: "Authors" },
        { kind: "text", name: "venue", label: "Journal / conference" },
        { kind: "text", name: "year", label: "Year" },
        { kind: "text", name: "doi", label: "DOI", placeholder: "10.xxxx/xxxxx" },
        { kind: "url", name: "url", label: "Link (PDF or page)" },
        { kind: "textarea", name: "summary", label: "Summary" },
      ] },
    ],
    schema: z.object({
      items: list(z.object({
        title: s(300), authors: s(300), venue: s(200), year: s(10),
        doi: z.string().max(200).regex(/^(10\.\d{4,9}\/\S+)?$/, "A DOI looks like 10.1234/abc").default(""),
        url: safeUrl.default(""), summary: s(1500),
      }), 40),
    }),
  }),
  def({
    type: "resources",
    label: "Resources / lessons",
    description: "Teaching materials, lessons or downloads, each with a PDF or link.",
    category: "work",
    defaultTitle: "Resources",
    fields: [
      { kind: "list", name: "items", label: "Resources", itemLabel: "Resource", max: 24, fields: [
        { kind: "text", name: "title", label: "Title" },
        { kind: "text", name: "audience", label: "Audience / level", placeholder: "Grade 9" },
        { kind: "textarea", name: "description", label: "Description" },
        { kind: "asset", name: "file", label: "PDF (optional)", accept: "document" },
        { kind: "url", name: "url", label: "Link (optional)" },
      ] },
    ],
    schema: z.object({ items: list(z.object({ title: s(160), audience: s(80), description: s(1000), file: optAsset, url: safeUrl.default("") }), 24) }),
  }),
  def({
    type: "testimonials",
    label: "Testimonials",
    description: "Quotes from colleagues, clients or students.",
    category: "general",
    defaultTitle: "What people say",
    fields: [
      { kind: "list", name: "items", label: "Quotes", itemLabel: "Quote", max: 12, fields: [
        { kind: "textarea", name: "quote", label: "Quote" },
        { kind: "text", name: "author", label: "Name" },
        { kind: "text", name: "role", label: "Role / relationship" },
      ] },
    ],
    schema: z.object({ items: list(z.object({ quote: s(800), author: s(100), role: s(120) }), 12) }),
  }),
  def({
    type: "links",
    label: "Link cards",
    description: "Cards linking to profiles, articles or external work.",
    category: "general",
    defaultTitle: "Elsewhere",
    fields: [
      { kind: "list", name: "items", label: "Links", itemLabel: "Link", max: 20, fields: [
        { kind: "text", name: "label", label: "Label" },
        { kind: "url", name: "url", label: "URL" },
        { kind: "text", name: "description", label: "Description" },
      ] },
    ],
    schema: z.object({ items: list(z.object({ label: s(80), url: safeUrl.default(""), description: s(200) }), 20) }),
  }),
  def({
    type: "text",
    label: "Text",
    description: "A free text section.",
    category: "general",
    defaultTitle: "Notes",
    fields: [{ kind: "textarea", name: "body", label: "Text" }],
    schema: z.object({ body: s(6000) }),
  }),
  def({
    type: "contact",
    label: "Contact",
    description: "A closing section with your email and links from the profile.",
    category: "profile",
    defaultTitle: "Contact",
    fields: [
      { kind: "textarea", name: "message", label: "Message", placeholder: "Open to roles in…" },
      { kind: "boolean", name: "showEmail", label: "Show email address" },
    ],
    schema: z.object({ message: s(600), showEmail: z.boolean().default(true) }),
  }),
];

export const blockDefinitionMap: Record<string, BlockDefinition> = Object.fromEntries(blockDefinitions.map((d) => [d.type, d]));

export function getBlockDefinition(type: string): BlockDefinition | undefined {
  return blockDefinitionMap[type];
}
