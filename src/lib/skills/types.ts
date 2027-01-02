import type { z } from "zod";
import type { aiDecision, OVERRIDE_KEYS, CATEGORIES } from "./schemas.mjs";

/**
 * Types of the skill engine. The schemas themselves live in schemas.mjs so the build scripts and the app share one
 * definition; these are the shapes the generated catalog and the runtime modules use.
 */

export type SkillCategory = (typeof CATEGORIES)[number];

/** A key an AI decision may override (for example density). */
export type OverrideKey = (typeof OVERRIDE_KEYS)[number];

export type OverrideValues = Partial<Record<OverrideKey, string>>;

/** One predesigned layout of a section: a name the model can pick, and the existing renderer setting that draws it. */
export interface CatalogVariant {
  id: string;
  name: string;
  summary: string;
  whenToUse: string;
  renderer: { component: string; config: Record<string, string> };
  /** The hero's older `data.layout` value this variant stands for, when it has one. */
  legacyLayout?: string;
  /** Overrides the variant applies by itself, in the AI's vocabulary. */
  defaults: OverrideValues;
  allowedOverrides: OverrideKey[];
  requires: string[];
}

/** What the client may know about a skill: metadata and variant menus, never instruction text. */
export interface SkillCatalogEntry {
  id: string;
  name: string;
  category: SkillCategory;
  version: string;
  description: string;
  /** Section types, or "*". */
  sections: string[];
  /** Professions, or "*". */
  professions: string[];
  /** Design directions, or "*". */
  directions: string[];
  required: string[];
  optional: string[];
  dependencies: string[];
  fallbackVariant: string | null;
  variants: CatalogVariant[];
}

/** The reply a model may give. Everything else in a reply is ignored. */
export type AiDecision = z.infer<typeof aiDecision>;

/** The operations the router knows. Each one names what the person or the app is doing; none of them needs a model to pick a skill. */
export type Operation = "select-variant" | "apply-default";

/** The outcome of choosing a layout for one section, whoever made the choice. */
export interface ResolvedDecision {
  section: string;
  variantId: string;
  /** Accepted overrides, in the AI's vocabulary. */
  overrides: OverrideValues;
  /** The same choice as the existing section design options (background, spacing and so on). Not persisted in Phase 1. */
  design: Partial<{ background: string; align: string; spacing: string; buttonStyle: string; buttonShape: string; cardSize: string }>;
  source: "model" | "deterministic" | "fallback";
  /** What was dropped or replaced, in plain sentences. Never contains portfolio content. */
  problems: string[];
}

/** The section has no registered skill, so the existing behaviour stays exactly as it is. */
export interface LegacyDecision {
  section: string;
  variantId: null;
  source: "legacy";
  problems: string[];
}
