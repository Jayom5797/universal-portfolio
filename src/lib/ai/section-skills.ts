/**
 * Section skills: how Prism AI writes each kind of section. One skill per section type.
 *
 * A skill says what the section is for, what the person can describe in the details box, the template the
 * writing must follow, and which fields the AI may write. Files, links and email addresses are never part of
 * a skill: the AI cannot create them. tests/section-skills.test.ts checks every skill against the real block schema.
 */

export type Tone = "professional" | "friendly" | "concise";
export type Length = "shorter" | "same" | "longer";

export const TONES: Tone[] = ["professional", "friendly", "concise"];
export const LENGTHS: Length[] = ["shorter", "same", "longer"];
export const TONE_LABEL: Record<Tone, string> = { professional: "Professional", friendly: "Friendly", concise: "Concise" };
export const LENGTH_LABEL: Record<Length, string> = { shorter: "Shorter", same: "Same", longer: "Longer" };
export const DETAILS_MAX = 1500;

export function toneLine(tone: Tone): string {
  if (tone === "friendly") return "Tone: warm and approachable, still in plain words and without exaggeration.";
  if (tone === "concise") return "Tone: concise and direct, with short sentences and no filler.";
  return "Tone: professional and clear, in plain words and without slang.";
}

export function lengthLine(length: Length, fresh: boolean): string {
  if (fresh) {
    if (length === "shorter") return "Length: brief. Say only the essentials.";
    if (length === "longer") return "Length: fuller. Use the details to say more, but add nothing that is not in them.";
    return "Length: normal for this kind of text.";
  }
  if (length === "shorter") return "Length: clearly shorter than the current text, about two thirds of it, keeping every fact.";
  if (length === "longer") return "Length: somewhat longer than the current text, up to about one and a half times, adding detail only from the person's own words.";
  return "Length: about the same as the current text.";
}

/** What Prism AI can create from the details box. */
export type CreateKind =
  | "text" // write or rewrite the text fields of the section
  | "list" // add new entries to the section's list
  | "skills" // regroup, and add skills the person names
  | "none"; // details cannot be used here

export interface EntryField {
  key: string;
  /** fact: copied from the details. prose: written, but every number and name must come from the details. tags: each must be named in the details. select: one of options. */
  kind: "fact" | "prose" | "tags" | "select";
  max: number;
  /** One short instruction for the model. */
  help: string;
  options?: string[];
  fallback?: string;
}

export interface EntrySpec {
  /** Name of the list inside the section's data. */
  list: string;
  /** What one entry is called, for messages. */
  noun: string;
  fields: EntryField[];
  /** Fields that identify an entry. An entry needs one of them, and two entries with the same ones are duplicates. */
  idKeys: string[];
  /** The most entries the section can hold. */
  max: number;
}

export interface SectionSkill {
  type: string;
  /** What the section is for. */
  purpose: string;
  /** The hint shown in the details box. */
  detailsHint: string;
  /** The template the writing follows, one rule per line. */
  template: string[];
  create: CreateKind;
  entry?: EntrySpec;
}

const skills: SectionSkill[] = [
  {
    type: "hero",
    purpose: "The first thing a visitor reads: who you are and what you do.",
    detailsHint: "Who you are and what you do. For example: final-year CS student, I build web apps, looking for SDE internships.",
    template: [
      "Headline: one line in the form 'role · focus', under 160 characters, with no full stop.",
      "Bio: two to three sentences in the first person: what you do, what you build or study, and what you are looking for.",
      "Say what the person does. Do not describe how good they are.",
    ],
    create: "text",
  },
  {
    type: "about",
    purpose: "A short introduction in your own words.",
    detailsHint: "Your story: what you work on, what you care about, what you want next.",
    template: [
      "One to three short paragraphs in the first person, separated by a blank line.",
      "Paragraph one: who you are and what you do. Paragraph two: what you work on or care about. Paragraph three, only if there is something to say: what you are looking for.",
    ],
    create: "text",
  },
  {
    type: "text",
    purpose: "A free text section.",
    detailsHint: "What this section should say.",
    template: ["Plain paragraphs separated by a blank line. Keep the structure the section already has."],
    create: "text",
  },
  {
    type: "skills",
    purpose: "Your skills, grouped so a visitor can scan them.",
    detailsHint: "Skills to add, separated by commas. For example: Rust, Docker, Figma.",
    template: [
      "Two to five groups, each with at least two skills.",
      "Group names are plain labels of one to three words, such as Languages, Frameworks, Databases, Cloud and Tools.",
      "Use each skill once, spelled the way the person wrote it.",
    ],
    create: "skills",
  },
  {
    type: "projects",
    purpose: "Work you built or led, each shown as a short card.",
    detailsHint: "Describe a project to add: what it does, who it is for, your role, the tools you used and the result.",
    template: [
      "Title: the project's name.",
      "Summary: one to two sentences on what it does. Say who it is for only if the person said so.",
      "Role: the person's part in it, for example 'Solo developer'.",
      "Tools: only tools the person named.",
      "Outcome: a result only if the person gave one. Otherwise leave it empty.",
    ],
    create: "list",
    entry: {
      list: "items", noun: "project", idKeys: ["title"], max: 24,
      fields: [
        { key: "title", kind: "fact", max: 120, help: "the project's name" },
        { key: "summary", kind: "prose", max: 1200, help: "one to two sentences on what it does; who it is for only if the person said so" },
        { key: "role", kind: "fact", max: 120, help: "the person's part in it, only if stated" },
        { key: "methods", kind: "tags", max: 60, help: "list of tools the person named" },
        { key: "outcome", kind: "prose", max: 400, help: "a result, only if the person gave one" },
      ],
    },
  },
  {
    type: "caseStudy",
    purpose: "One project told in depth.",
    detailsHint: "The problem, what you did and what came of it.",
    template: [
      "Context: the problem or situation, two to three sentences.",
      "Approach: what the person did and how, two to four sentences.",
      "Outcome: the result. Give numbers only if the person gave them.",
    ],
    create: "text",
  },
  {
    type: "experience",
    purpose: "Jobs, internships and other roles.",
    detailsHint: "Describe a role to add: your title, the organisation, the dates and what you did.",
    template: [
      "Role and organisation exactly as the person wrote them.",
      "Start and end as written, for example '2025' or 'Present'.",
      "Summary: one to two sentences on what the person did, starting with a verb and without 'I'.",
    ],
    create: "list",
    entry: {
      list: "items", noun: "role", idKeys: ["role", "org"], max: 20,
      fields: [
        { key: "role", kind: "fact", max: 120, help: "the job title as written" },
        { key: "org", kind: "fact", max: 120, help: "the organisation as written" },
        { key: "start", kind: "fact", max: 30, help: "start date as written, for example 2025" },
        { key: "end", kind: "fact", max: 30, help: "end date as written, or Present" },
        { key: "summary", kind: "prose", max: 1500, help: "one to two sentences on what the person did, starting with a verb, without 'I'" },
      ],
    },
  },
  {
    type: "education",
    purpose: "Degrees, courses and institutions.",
    detailsHint: "Describe an entry to add: degree or course, institution and years.",
    template: [
      "Degree and institution exactly as the person wrote them.",
      "Dates as written.",
      "Notes: one short sentence, only if the person gave something to say.",
    ],
    create: "list",
    entry: {
      list: "items", noun: "entry", idKeys: ["degree", "institution"], max: 12,
      fields: [
        { key: "degree", kind: "fact", max: 160, help: "the degree or course as written" },
        { key: "institution", kind: "fact", max: 160, help: "the school or university as written" },
        { key: "start", kind: "fact", max: 30, help: "start year as written" },
        { key: "end", kind: "fact", max: 30, help: "end year as written" },
        { key: "notes", kind: "prose", max: 800, help: "one short sentence, only if the person gave something to say" },
      ],
    },
  },
  {
    type: "achievements",
    purpose: "Certifications, awards and achievements.",
    detailsHint: "Describe one to add: its title, who issued it and when.",
    template: [
      "Title, issuer and date exactly as the person wrote them.",
      "Type: certification, award or achievement.",
      "Never add a link. The person adds it themselves.",
    ],
    create: "list",
    entry: {
      list: "items", noun: "entry", idKeys: ["title", "issuer"], max: 24,
      fields: [
        { key: "title", kind: "fact", max: 160, help: "the title as written" },
        { key: "kind", kind: "select", max: 20, help: "certification, award or achievement", options: ["certification", "award", "achievement"], fallback: "achievement" },
        { key: "issuer", kind: "fact", max: 120, help: "who issued it, as written" },
        { key: "date", kind: "fact", max: 30, help: "the date as written" },
      ],
    },
  },
  {
    type: "repos",
    purpose: "Repository cards imported from GitHub.",
    detailsHint: "",
    template: ["Descriptions are reworded in one line. Names, languages, stars and links come from GitHub."],
    create: "none",
  },
  {
    type: "equipment",
    purpose: "Machines, instruments and tools you have worked with.",
    detailsHint: "Describe equipment to add: its name, capacity or model, and what you did with it.",
    template: [
      "Name and capacity or model as the person wrote them.",
      "Notes: one short line on what the person did with it.",
    ],
    create: "list",
    entry: {
      list: "items", noun: "machine", idKeys: ["name"], max: 30,
      fields: [
        { key: "name", kind: "fact", max: 100, help: "the name or brand as written" },
        { key: "spec", kind: "fact", max: 80, help: "capacity or model as written" },
        { key: "notes", kind: "prose", max: 300, help: "one short line on what the person did with it" },
      ],
    },
  },
  {
    type: "model3d",
    purpose: "An interactive 3D model with a short description.",
    detailsHint: "What the model is and what a visitor should look at.",
    template: ["One to two sentences on what the model is and what to look at.", "Do not describe the file itself."],
    create: "text",
  },
  {
    type: "gallery",
    purpose: "An image grid with captions.",
    detailsHint: "",
    template: [],
    create: "none",
  },
  {
    type: "document",
    purpose: "A PDF with a short description.",
    detailsHint: "What the document is and why it is worth opening.",
    template: ["One to two sentences on what the document is and what it shows."],
    create: "text",
  },
  {
    type: "chart",
    purpose: "KPI cards and a chart.",
    detailsHint: "",
    template: [],
    create: "none",
  },
  {
    type: "publications",
    purpose: "Papers and articles.",
    detailsHint: "Describe a paper to add: its title, authors, venue and year.",
    template: [
      "Title, authors, venue and year exactly as the person wrote them.",
      "Summary: one to two sentences on what the paper shows, using only what the person wrote.",
      "Never add a DOI or a link.",
    ],
    create: "list",
    entry: {
      list: "items", noun: "publication", idKeys: ["title"], max: 40,
      fields: [
        { key: "title", kind: "fact", max: 300, help: "the paper's title as written" },
        { key: "authors", kind: "fact", max: 300, help: "the authors as written" },
        { key: "venue", kind: "fact", max: 200, help: "the journal or conference as written" },
        { key: "year", kind: "fact", max: 10, help: "the year as written" },
        { key: "summary", kind: "prose", max: 1500, help: "one to two sentences on what the paper shows, using only what the person wrote" },
      ],
    },
  },
  {
    type: "resources",
    purpose: "Lessons, materials and downloads.",
    detailsHint: "Describe a resource to add: its title, who it is for and what it covers.",
    template: [
      "Title and audience as the person wrote them.",
      "Description: one to two sentences on what it covers and how it is used.",
      "Never add a link or a file.",
    ],
    create: "list",
    entry: {
      list: "items", noun: "resource", idKeys: ["title"], max: 24,
      fields: [
        { key: "title", kind: "fact", max: 160, help: "the title as written" },
        { key: "audience", kind: "fact", max: 80, help: "who it is for, as written" },
        { key: "description", kind: "prose", max: 1000, help: "one to two sentences on what it covers and how it is used" },
      ],
    },
  },
  {
    type: "testimonials",
    purpose: "Quotes from other people.",
    detailsHint: "",
    template: [],
    create: "none",
  },
  {
    type: "links",
    purpose: "Link cards.",
    detailsHint: "",
    template: [],
    create: "none",
  },
  {
    type: "contact",
    purpose: "How people can reach you and what you are open to.",
    detailsHint: "What you are open to: roles, projects, collaborations.",
    template: [
      "One to two sentences in the first person about what the person is open to.",
      "Never add an email address, phone number or link.",
    ],
    create: "text",
  },
];

export const sectionSkills: Record<string, SectionSkill> = Object.fromEntries(skills.map((s) => [s.type, s]));

export function skillFor(type: string): SectionSkill | undefined {
  return sectionSkills[type];
}
