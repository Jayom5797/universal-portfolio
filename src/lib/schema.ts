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
});
export type ThemeSettings = z.infer<typeof themeSettings>;

export const blockBase = z.object({
  id: z.string().min(1).max(64),
  type: z.string().min(1).max(40),
  visible: z.boolean().default(true),
  title: z.string().max(120).default(""),
  data: z.record(z.string(), z.unknown()).default({}),
});
export type Block = z.infer<typeof blockBase>;

export const portfolioDoc = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  presetId: z.string().max(40).default("blank"),
  /** True when the content is sample data shipped with the product. Shown as a banner when rendered. */
  isDemo: z.boolean().default(false),
  theme: themeSettings,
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
