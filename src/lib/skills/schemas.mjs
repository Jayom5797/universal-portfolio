import { z } from "zod";

/**
 * The shared definition of a skill: what a skill's metadata and variants may contain, how an AI decision looks, and the
 * fixed vocabulary of overrides. It is plain JavaScript with no Node imports, so the build scripts (which run on Node
 * without a TypeScript runner) and the app (browser and server) use the same rules. The tree-wide checks that need
 * files live in scripts/lib.
 */

export const SKILLS_SCHEMA_VERSION = 1;

export const CATEGORIES = /** @type {const} */ (["section", "design-direction", "profession", "foundation", "motion", "quality"]);

/** Folder under `skills/` that holds each category. A skill's id is `<category>.<folder name>`. */
export const CATEGORY_DIR = {
  section: "sections",
  "design-direction": "design-directions",
  profession: "professions",
  foundation: "foundations",
  motion: "motion",
  quality: "quality",
};

/** Size limits, in characters. The build fails when a file goes over, and the router never builds a request above the request limit. */
export const LIMITS = {
  mainChars: 1800,
  skillChars: 3800,
  variantChars: 1200,
  catalogEntryChars: 2400,
  menuVariants: 12,
  requestInstructionChars: 6000,
  sampleChars: 6000,
};

const NAME = "[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
export const SKILL_ID = new RegExp(`^(?:${CATEGORIES.join("|")})\\.${NAME}$`);
export const VARIANT_ID = new RegExp(`^${NAME}\\.${NAME}$`);
export const NAME_PART = new RegExp(`^${NAME}$`);
const WORD = new RegExp(`^(?:\\*|${NAME})$`);
/** A section type as the app names it (caseStudy), or "*". */
const SECTION_WORD = /^(?:\*|[a-z][A-Za-z0-9]*)$/;
const SEMVER = /^\d+\.\d+\.\d+$/;
/** A place in the portfolio a skill reads: profile.name, data.layout, theme.accent. */
const INPUT_PATH = /^(?:profile|data|theme)(?:\.[A-Za-z][A-Za-z0-9]*)+$/;

/**
 * The only things an AI decision may adjust about a section. Each maps onto one of the existing section design options
 * (see blockDesign in src/lib/schema.ts); tests check that every value here is accepted by that schema.
 * `density` is the page-level word for the existing `spacing` option.
 */
export const OVERRIDE_SPEC = {
  alignment: { design: "align", values: { left: "left", center: "center" } },
  density: { design: "spacing", values: { compact: "compact", balanced: "regular", spacious: "roomy" } },
  background: { design: "background", values: { plain: "plain", tint: "tint", accent: "accent", contrast: "contrast" } },
  buttonStyle: { design: "buttonStyle", values: { solid: "solid", outline: "outline", soft: "soft" } },
  buttonShape: { design: "buttonShape", values: { square: "square", rounded: "rounded", pill: "pill" } },
  cardSize: { design: "cardSize", values: { small: "small", medium: "medium", large: "large" } },
};
/** The keys of OVERRIDE_SPEC, written out so TypeScript sees them as a fixed list. A test checks the two agree. */
export const OVERRIDE_KEYS = /** @type {const} */ (["alignment", "density", "background", "buttonStyle", "buttonShape", "cardSize"]);

const text = (min, max) => z.string().trim().min(min).max(max);
const word = z.string().regex(WORD);

/** metadata.json of a skill. Unknown keys are refused so a typo cannot silently do nothing. */
export const skillMetadata = z.strictObject({
  id: z.string().regex(SKILL_ID),
  name: text(1, 60),
  category: z.enum(CATEGORIES),
  version: z.string().regex(SEMVER),
  description: text(1, 220),
  appliesTo: z.strictObject({
    sections: z.array(z.string().regex(SECTION_WORD)).min(1).max(30),
    professions: z.array(word).min(1).max(30),
    directions: z.array(word).min(1).max(30),
  }),
  inputs: z.strictObject({
    required: z.array(z.string().regex(INPUT_PATH)).max(20),
    optional: z.array(z.string().regex(INPUT_PATH)).max(30),
  }),
  dependencies: z.array(z.string().regex(SKILL_ID)).max(10),
  fallbackVariant: z.string().regex(VARIANT_ID).nullable(),
  /** Quality skills only: every check the skill claims, each one either a function that runs or a documented manual procedure. */
  checks: z.array(z.discriminatedUnion("kind", [
    z.strictObject({ id: z.string().regex(new RegExp(`^${NAME}$`)), kind: z.literal("code"), ref: z.string().regex(/^[a-zA-Z][A-Za-z0-9]{2,60}$/), says: text(1, 160) }),
    z.strictObject({ id: z.string().regex(new RegExp(`^${NAME}$`)), kind: z.literal("manual"), procedure: text(10, 240), verified: text(3, 80), says: text(1, 160) }),
  ])).max(8).optional(),
});

/** One file in a section skill's variants/ folder: a named, predesigned layout that points at an existing renderer. */
export const variantFile = z.strictObject({
  id: z.string().regex(VARIANT_ID),
  name: text(1, 40),
  summary: text(1, 140),
  whenToUse: text(1, 200),
  renderer: z.strictObject({
    component: z.string().regex(/^[a-z][A-Za-z0-9]*$/),
    config: z.record(z.string(), z.string().max(40)),
  }),
  /** The value of the section's older `data.layout` setting that this variant stands for (the hero's "split" and "center"), so a section saved before layouts existed resolves to it. */
  legacyLayout: z.string().max(20).optional(),
  defaults: z.record(z.string(), z.string()).default({}),
  allowedOverrides: z.array(z.enum(OVERRIDE_KEYS)).max(OVERRIDE_KEYS.length).default([]),
  requires: z.array(z.string().regex(INPUT_PATH)).max(10).default([]),
}).superRefine((v, ctx) => {
  for (const [k, val] of Object.entries(v.defaults)) {
    const spec = OVERRIDE_SPEC[k];
    if (!spec) ctx.addIssue({ code: "custom", path: ["defaults", k], message: `"${k}" is not a known override` });
    else if (!(val in spec.values)) ctx.addIssue({ code: "custom", path: ["defaults", k], message: `"${val}" is not a value of ${k}` });
  }
});

/** skills/manifest.json: what the skills may refer to. A test confirms it matches the app's real section types, themes, presets and renderers. */
export const manifestSchema = z.strictObject({
  schemaVersion: z.literal(SKILLS_SCHEMA_VERSION),
  sections: z.array(z.string().regex(new RegExp(`^[a-z][A-Za-z0-9]*$`))).min(1),
  professions: z.array(z.string().regex(new RegExp(`^${NAME}$`))).min(1),
  directions: z.array(z.string().regex(new RegExp(`^${NAME}$`))).min(1),
  /** The themes and accents of the app (lib/schema.ts), which direction configs may name. A test keeps them equal. */
  themes: z.array(z.string().regex(new RegExp(`^${NAME}$`))).min(1),
  accents: z.array(z.string().regex(new RegExp(`^${NAME}$`))).min(1),
  // storedIn says where a layout choice is kept: in the section's own data (hero's layout), or in design.variant.
  renderers: z.record(z.string(), z.strictObject({
    storedIn: z.enum(["data", "design.variant"]).default("data"),
    config: z.record(z.string(), z.array(z.string().max(40)).min(1)),
  })),
});
/**
 * examples/sample-*.json in a section skill: a small fictional portfolio section (content and, when the layout needs it,
 * a profile) that the tests and the layout checks render. The other files in examples/ are AI decisions.
 */
export const SAMPLE_PREFIX = "sample-";
export const sampleFile = z.strictObject({
  section: z.string().regex(/^[a-z][A-Za-z0-9]*$/),
  title: text(1, 120),
  data: z.record(z.string(), z.unknown()),
  profile: z.record(z.string(), z.unknown()).optional(),
});

/**
 * What the model may return. Anything else in the reply is ignored, and every field is checked against the
 * registered skills before use (see validator.ts). The model never returns code, CSS, colours or copy.
 */
export const aiDecision = z.object({
  section: z.string().min(1).max(40),
  variantId: z.string().min(1).max(60),
  overrides: z.record(z.string().max(30), z.unknown()).optional(),
});

/**
 * Checks overrides against a variant. Returns the accepted ones (in the AI's vocabulary) and a sentence for each one
 * that was dropped. An override the variant does not allow, or with a value that is not listed, is dropped, never guessed at.
 */
export function checkOverrides(allowed, overrides) {
  const accepted = {};
  const problems = [];
  if (overrides === undefined || overrides === null) return { accepted, problems };
  if (typeof overrides !== "object" || Array.isArray(overrides)) return { accepted, problems: ["overrides is not an object"] };
  for (const key of Object.keys(overrides)) {
    const spec = Object.prototype.hasOwnProperty.call(OVERRIDE_SPEC, key) ? OVERRIDE_SPEC[key] : undefined;
    if (!spec) { problems.push(`override "${key.slice(0, 30)}" is not a known override`); continue; }
    if (!allowed.includes(key)) { problems.push(`override "${key}" is not allowed for this variant`); continue; }
    const value = overrides[key];
    if (typeof value !== "string" || !Object.prototype.hasOwnProperty.call(spec.values, value)) { problems.push(`value of "${key}" is not one of ${Object.keys(spec.values).join(", ")}`); continue; }
    accepted[key] = value;
  }
  return { accepted, problems };
}

/** Converts overrides or defaults (the AI's vocabulary) to the existing section design options. */
export function toDesignOptions(values) {
  const out = {};
  for (const [k, v] of Object.entries(values ?? {})) {
    const spec = Object.prototype.hasOwnProperty.call(OVERRIDE_SPEC, k) ? OVERRIDE_SPEC[k] : undefined;
    if (spec && Object.prototype.hasOwnProperty.call(spec.values, v)) out[spec.design] = spec.values[v];
  }
  return out;
}

/* ---------- Deterministic configuration of the non-section skills ---------- */
export const THEME_IDS = ["minimal", "editorial", "technical", "showcase"];
export const ACCENT_IDS = ["blue", "teal", "orange", "rose", "violet", "slate"];
/** The four fonts the app loads. A direction picks among them; it cannot ask for another. */
export const FONT_KEYS = ["sans", "serif", "display", "mono"];
/** The only page tokens a direction may override. None is a colour, so the contrast of every theme and accent is unchanged. */
export const DIRECTION_TOKEN_KEYS = ["--pf-width", "--pf-space", "--pf-radius", "--pf-h1-size", "--pf-h2-size", "--pf-heading-weight", "--pf-heading-tracking", "--pf-h2-transform", "--pf-h2-prefix", "--pf-card-min", "--pf-section-rule", "--pf-card-border", "--pf-card-shadow"];
/** A token value is a short CSS value from a plain alphabet: no url(), no braces, no semicolons, no escapes. */
export const SAFE_TOKEN_VALUE = /^(?!.*(?:url|expression|import|javascript))[A-Za-z0-9 .,%()'>\-#/+*]{1,110}$/i;
export const MOTION_ENTRANCES = ["none", "fade", "rise", "slide", "scale", "cinematic"];
const sectionType = z.string().regex(/^[a-z][A-Za-z0-9]*$/);
const nameId = z.string().regex(new RegExp(`^${NAME}$`));
const enum3 = (a) => z.enum(a);
const keyword = z.string().regex(/^[a-z][a-z ]{2,24}$/);
/** config.json of a design-direction skill. */
export const directionConfig = z.strictObject({
  themes: z.array(z.enum(THEME_IDS)).min(1).max(4),
  accents: z.array(z.enum(ACCENT_IDS)).min(1).max(6),
  modes: z.array(z.enum(["light", "dark"])).min(1).max(2),
  tokens: z.partialRecord(z.enum(DIRECTION_TOKEN_KEYS), z.string().regex(SAFE_TOKEN_VALUE)).default({}),
  headingFont: z.enum(FONT_KEYS).optional(),
  density: enum3(["compact", "balanced", "spacious"]),
  rhythm: nameId,
  align: enum3(["left", "center"]).default("left"),
  cardSize: enum3(["small", "medium", "large"]),
  button: z.strictObject({ style: enum3(["solid", "outline", "soft"]), shape: enum3(["square", "rounded", "pill"]) }),
  image: nameId,
  motion: nameId,
  layouts: z.record(sectionType, z.array(z.string().regex(VARIANT_ID)).min(1).max(3)),
  avoid: z.strictObject({
    layouts: z.array(z.string().regex(VARIANT_ID)).max(12).default([]),
    accents: z.array(z.enum(ACCENT_IDS)).max(5).default([]),
    modes: z.array(z.enum(["light", "dark"])).max(1).default([]),
    motion: z.array(nameId).max(6).default([]),
  }).default({ layouts: [], accents: [], modes: [], motion: [] }),
  keywords: z.array(keyword).min(1).max(8),
});
/** config.json of a profession skill. It holds no content: only which sections matter, how to arrange them, and what to suggest. */
export const professionConfig = z.strictObject({
  presetIds: z.array(nameId).max(3).default([]),
  keywords: z.array(keyword).min(2).max(10),
  sections: z.array(sectionType).min(3).max(14),
  priorities: z.array(sectionType).min(1).max(4),
  layouts: z.record(sectionType, z.string().regex(VARIANT_ID)),
  directions: z.array(nameId).min(2).max(4),
  cta: z.strictObject({ label: z.string().regex(/^[A-Z][A-Za-z ]{3,28}$/), targets: z.array(enum3(["email", "link"])).min(1).max(2) }),
  /** When the key section has no content, the value section is emphasised instead. Nothing is added. */
  fallbacks: z.record(sectionType, sectionType).default({}),
});
/** config.json of a motion skill: one supported preset. Each id has matching rules in globals.css, and a test checks that. */
export const motionConfig = z.strictObject({
  entrance: enum3(MOTION_ENTRANCES),
  stagger: z.boolean(),
  hover: enum3(["default", "none", "lift", "glow"]),
  links: enum3(["default", "underline"]),
  duration: enum3(["fast", "normal", "slow"]),
});
const rem = z.number().min(0.5).max(40);
const foundationSchemas = {
  typography: z.strictObject({ headingFonts: z.array(z.enum(FONT_KEYS)).min(1), maxFamilies: z.number().int().min(1).max(4), h1Rem: z.tuple([rem, rem]), h2Rem: z.tuple([rem, rem]) }),
  color: z.strictObject({ minTextContrast: z.number().min(3).max(7), minGraphicContrast: z.number().min(2).max(4.5), maxStrongBands: z.number().int().min(0).max(4) }),
  spacing: z.strictObject({ scale: z.strictObject({ compact: z.number(), regular: z.number(), roomy: z.number() }) }),
  hierarchy: z.strictObject({ maxH1: z.number().int().min(1).max(1), maxPrimaryButtonsPerSection: z.number().int().min(1).max(2), sectionHeadingLevel: z.number().int().min(2).max(2) }),
  grid: z.strictObject({ cardMinRem: z.strictObject({ small: rem, medium: rem, large: rem }), maxColumns: z.number().int().min(2).max(6), containerBreakpointsRem: z.array(z.number().min(20).max(80)).min(2).max(10) }),
  responsive: z.strictObject({ widths: z.array(z.number().int().min(320).max(2560)).min(3).max(6), noHorizontalOverflow: z.literal(true), containerQueriesOnly: z.literal(true) }),
  composition: z.strictObject({ maxSameShapeInRow: z.number().int().min(1).max(3), shapes: z.record(z.string().regex(VARIANT_ID), nameId) }),
  density: z.strictObject({ levels: z.strictObject({ compact: z.strictObject({ spacing: enum3(["compact", "regular", "roomy"]), cardSize: enum3(["small", "medium", "large"]) }), balanced: z.strictObject({ spacing: enum3(["compact", "regular", "roomy"]), cardSize: enum3(["small", "medium", "large"]) }), spacious: z.strictObject({ spacing: enum3(["compact", "regular", "roomy"]), cardSize: enum3(["small", "medium", "large"]) }) }) }),
  rhythm: z.strictObject({ maxStrong: z.number().int().min(0).max(4), patterns: z.record(nameId, z.strictObject({ cycle: z.array(enum3(["plain", "tint", "accent", "contrast"])).min(1).max(6), contact: enum3(["plain", "tint", "accent", "contrast"]) })) }),
  "image-treatment": z.strictObject({ treatments: z.record(nameId, z.strictObject({ filter: z.string().regex(SAFE_TOKEN_VALUE), radius: z.string().regex(SAFE_TOKEN_VALUE), frame: z.string().regex(SAFE_TOKEN_VALUE) })) }),
};
/** The config schema for a skill of the given category and folder name, or undefined when the category has no config. */
export function configSchemaFor(category, folder) {
  if (category === "design-direction") return directionConfig;
  if (category === "profession") return professionConfig;
  if (category === "motion") return motionConfig;
  if (category === "foundation") return foundationSchemas[folder];
  return undefined;
}
export const FOUNDATION_FOLDERS = Object.keys(foundationSchemas);
/** Categories whose skill text is for people and for the build's checks only. Their rules are enforced by code, so no request carries them. */
export const CODE_ENFORCED = ["foundation", "motion"];
