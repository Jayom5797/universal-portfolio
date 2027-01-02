import { z } from "zod";

/** Current document schema version. Bump and add a migration in migrate.ts when the shape changes. */
export const SCHEMA_VERSION = 1;

const MAX_TEXT = 4000;

/** Only http(s) and mailto URLs are accepted anywhere in a portfolio. */
export const safeUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || /^(https?:\/\/|mailto:)/i.test(v), {
    message: "Use a full link starting with https:// (or mailto:)",
  });

/** A reference to a file the server validated and stored in S3, or a bundled sample under /samples. */
export const assetRef = z.object({
  key: z.string().max(300),
  name: z.string().max(200).default(""),
  mime: z.string().max(100).default(""),
  size: z.number().int().nonnegative().default(0),
});
export type AssetRef = z.infer<typeof assetRef>;

/** Where a claim came from. A link is a source, not a verification. */
export const provenance = z.enum(["self-reported", "source-linked"]);

export const linkItem = z.object({ label: z.string().max(80), url: safeUrl });

export const profileSchema = z.object({
  name: z.string().trim().max(100).default(""),
  headline: z.string().max(160).default(""),
  bio: z.string().max(MAX_TEXT).default(""),
  location: z.string().max(100).default(""),
  email: z.string().max(200).default(""),
  avatar: assetRef.nullable().default(null),
  links: z.array(linkItem).max(12).default([]),
});
export type Profile = z.infer<typeof profileSchema>;

export const themeIds = ["minimal", "editorial", "technical", "showcase"] as const;
export const themeId = z.enum(themeIds);
export type ThemeId = z.infer<typeof themeId>;

export const accentIds = ["blue", "teal", "orange", "rose", "violet", "slate"] as const;

export const themeSettings = z.object({
  id: themeId.default("minimal"),
  mode: z.enum(["light", "dark"]).default("light"),
  accent: z.enum(accentIds).default("blue"),
  /** A design direction by id, for example "cinematic". Optional: a theme with none looks as it always has. An id that is not registered is ignored when drawing. */
  direction: z.string().max(40).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/).optional(),
  /** A motion preset by id, for example "rise". Optional, and ignored when it is not registered. */
  motion: z.string().max(40).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/).optional(),
});
export type ThemeSettings = z.infer<typeof themeSettings>;

/**
 * How one section looks. Every value is one of a fixed set, and colours come from the portfolio's own theme and
 * accent, so any choice is readable in light and dark. A section without `design` looks as the theme draws it.
 */
export const designBackgrounds = ["plain", "tint", "accent", "contrast"] as const;
export const blockDesign = z.object({
  /** plain: the page colour. tint: a faint wash of the accent. accent: the accent colour. contrast: the theme's opposite mode. */
  background: z.enum(designBackgrounds).default("plain"),
  align: z.enum(["left", "center"]).default("left"),
  spacing: z.enum(["compact", "regular", "roomy"]).default("regular"),
  buttonStyle: z.enum(["solid", "outline", "soft"]).default("solid"),
  buttonShape: z.enum(["square", "rounded", "pill"]).default("rounded"),
  /** How wide the cards of a card grid are, so a grid has more or fewer columns. */
  cardSize: z.enum(["small", "medium", "large"]).default("medium"),
  /** A button at the end of the section. `target` is "email" or "link:<n>", the n-th link of the profile. It never holds a web address itself. */
  cta: z.object({
    label: z.string().trim().min(1).max(40),
    target: z.string().regex(/^(email|link:\d{1,2})$/),
  }).nullable().default(null),
  /**
   * A predesigned layout of this section, by id, for example "projects.featured". Optional: a section without one looks
   * as it always has. The id only has to be well formed here; an id that is not registered for the section is ignored
   * when the section is drawn, so the section falls back to its default layout.
   */
  variant: z.string().max(60).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/).optional(),
  /**
   * True when the layout was chosen by Prism AI or a design plan, not by the person. Such a layout may be replaced by a later
   * plan. A layout without this mark was chosen by the person and is kept unless they ask for another.
   */
  auto: z.literal(true).optional(),
});
export type BlockDesign = z.infer<typeof blockDesign>;

export const blockBase = z.object({
  id: z.string().min(1).max(64),
  type: z.string().min(1).max(40),
  visible: z.boolean().default(true),
  title: z.string().max(120).default(""),
  data: z.record(z.string(), z.unknown()).default({}),
  design: blockDesign.optional(),
});
export type Block = z.infer<typeof blockBase>;

export const portfolioDoc = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  presetId: z.string().max(40).default("blank"),
  /** True when the content is sample data shipped with the product. Shown as a banner when rendered. */
  isDemo: z.boolean().default(false),
  theme: themeSettings,
  /** The person's profession, by id (for example "photographer"), when they chose one. Used only to recommend a design. */
  profession: z.string().max(40).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/).optional(),
  profile: profileSchema,
  blocks: z.array(blockBase).max(60),
});
export type PortfolioDoc = z.infer<typeof portfolioDoc>;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, "3 to 40 characters: lowercase letters, numbers and hyphens, not at the start or end");

export const RESERVED_SLUGS = new Set(["admin", "api", "app", "dashboard", "editor", "login", "signin", "signup", "examples", "templates", "new", "settings"]);

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}
