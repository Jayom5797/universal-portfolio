import type { CSSProperties } from "react";
import { mix } from "@/lib/color";
import { directionTokens, motionIds } from "@/lib/skills/generated/tokens.generated";
import type { designBackgrounds, ThemeId, ThemeSettings } from "@/lib/schema";

/** A visual theme: tokens only. It never touches content, so switching themes cannot lose data. */
export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  fonts: { heading: string; body: string; chip: string };
  tokens: Record<string, string>;
  light: Record<string, string>;
  dark: Record<string, string>;
}

const FONT_SANS = "var(--font-inter), system-ui, sans-serif";
const FONT_SERIF = "var(--font-fraunces), Georgia, serif";
const FONT_MONO = "var(--font-mono-jb), ui-monospace, monospace";
const FONT_DISPLAY = "var(--font-grotesk), var(--font-inter), sans-serif";

export const themes: ThemeDefinition[] = [
  {
    id: "minimal",
    name: "Minimal",
    description: "Neutral, generous whitespace, clear type.",
    fonts: { heading: FONT_SANS, body: FONT_SANS, chip: FONT_SANS },
    tokens: {
      "--pf-width": "120rem", "--pf-space": "4.5rem", "--pf-radius": "0.75rem", "--pf-h1-size": "3.4rem", "--pf-h2-size": "1.5rem",
      "--pf-heading-weight": "650", "--pf-heading-tracking": "-0.02em", "--pf-h2-transform": "none", "--pf-h2-prefix": "''",
      "--pf-card-min": "17rem", "--pf-section-rule": "0",
    },
    light: { "--pf-bg": "#ffffff", "--pf-fg": "#18181b", "--pf-muted": "#5b5b66", "--pf-card": "#fafafa", "--pf-border": "#e4e4e7",
      "--pf-card-border": "1px solid #ececf0", "--pf-card-shadow": "none", "--pf-chip-bg": "#f1f1f4", "--pf-chip-fg": "#3f3f46" },
    dark: { "--pf-bg": "#0f0f12", "--pf-fg": "#f4f4f5", "--pf-muted": "#a1a1aa", "--pf-card": "#17171b", "--pf-border": "#2a2a31",
      "--pf-card-border": "1px solid #26262c", "--pf-card-shadow": "none", "--pf-chip-bg": "#232329", "--pf-chip-fg": "#d4d4d8" },
  },
  {
    id: "editorial",
    name: "Editorial",
    description: "Serif headlines, strong hierarchy, story-led.",
    fonts: { heading: FONT_SERIF, body: FONT_SANS, chip: FONT_SANS },
    tokens: {
      "--pf-width": "120rem", "--pf-space": "5rem", "--pf-radius": "0.25rem", "--pf-h1-size": "4.4rem", "--pf-h2-size": "2.1rem",
      "--pf-heading-weight": "500", "--pf-heading-tracking": "-0.015em", "--pf-h2-transform": "none", "--pf-h2-prefix": "''",
      "--pf-card-min": "20rem", "--pf-section-rule": "1px solid var(--pf-border)",
    },
    light: { "--pf-bg": "#fbf8f3", "--pf-fg": "#1f1a14", "--pf-muted": "#6b6257", "--pf-card": "#fffdf9", "--pf-border": "#e5ddd0",
      "--pf-card-border": "1px solid #e9e1d4", "--pf-card-shadow": "none", "--pf-chip-bg": "#f1ebe1", "--pf-chip-fg": "#4a4036" },
    dark: { "--pf-bg": "#16130f", "--pf-fg": "#f3ede4", "--pf-muted": "#b3a897", "--pf-card": "#1e1a15", "--pf-border": "#3a332a",
      "--pf-card-border": "1px solid #342d25", "--pf-card-shadow": "none", "--pf-chip-bg": "#2a241d", "--pf-chip-fg": "#e2d7c7" },
  },
  {
    id: "technical",
    name: "Technical",
    description: "Precise grid, mono labels, specs up front.",
    fonts: { heading: FONT_DISPLAY, body: FONT_SANS, chip: FONT_MONO },
    tokens: {
      "--pf-width": "120rem", "--pf-space": "3.75rem", "--pf-radius": "0.25rem", "--pf-h1-size": "3.6rem", "--pf-h2-size": "0.95rem",
      "--pf-heading-weight": "600", "--pf-heading-tracking": "0.06em", "--pf-h2-transform": "uppercase", "--pf-h2-prefix": "'//'",
      "--pf-card-min": "16rem", "--pf-section-rule": "1px dashed var(--pf-border)",
    },
    light: { "--pf-bg": "#f6f7f9", "--pf-fg": "#0d1117", "--pf-muted": "#57606a", "--pf-card": "#ffffff", "--pf-border": "#d0d7de",
      "--pf-card-border": "1px solid #d0d7de", "--pf-card-shadow": "none", "--pf-chip-bg": "#eaeef2", "--pf-chip-fg": "#24292f" },
    dark: { "--pf-bg": "#0b0f14", "--pf-fg": "#e6edf3", "--pf-muted": "#8b949e", "--pf-card": "#11161d", "--pf-border": "#30363d",
      "--pf-card-border": "1px solid #30363d", "--pf-card-shadow": "none", "--pf-chip-bg": "#1b222c", "--pf-chip-fg": "#c9d1d9" },
  },
  {
    id: "showcase",
    name: "Showcase",
    description: "Big imagery, bold display type, visual-first.",
    fonts: { heading: FONT_DISPLAY, body: FONT_SANS, chip: FONT_SANS },
    tokens: {
      "--pf-width": "120rem", "--pf-space": "5.5rem", "--pf-radius": "1.25rem", "--pf-h1-size": "5rem", "--pf-h2-size": "2.4rem",
      "--pf-heading-weight": "700", "--pf-heading-tracking": "-0.035em", "--pf-h2-transform": "none", "--pf-h2-prefix": "''",
      "--pf-card-min": "22rem", "--pf-section-rule": "0",
    },
    light: { "--pf-bg": "#f3f2ef", "--pf-fg": "#111111", "--pf-muted": "#5f5d58", "--pf-card": "#ffffff", "--pf-border": "#dedbd4",
      "--pf-card-border": "0", "--pf-card-shadow": "0 10px 30px -12px rgba(0,0,0,.18)", "--pf-chip-bg": "#e8e6e0", "--pf-chip-fg": "#2b2a27" },
    dark: { "--pf-bg": "#0a0a0a", "--pf-fg": "#fafafa", "--pf-muted": "#a3a3a3", "--pf-card": "#161616", "--pf-border": "#2b2b2b",
      "--pf-card-border": "0", "--pf-card-shadow": "0 10px 30px -12px rgba(0,0,0,.7)", "--pf-chip-bg": "#202020", "--pf-chip-fg": "#e5e5e5" },
  },
];

/** Accent colours, each with a light-mode and dark-mode value chosen for >= 4.5:1 contrast against the theme backgrounds. */
export const accents: Record<ThemeSettings["accent"], { label: string; light: string; dark: string }> = {
  blue: { label: "Blue", light: "#1d4ed8", dark: "#7aa2ff" },
  teal: { label: "Teal", light: "#0f766e", dark: "#4fd1c5" },
  orange: { label: "Orange", light: "#c2410c", dark: "#fb923c" },
  rose: { label: "Rose", light: "#be123c", dark: "#fb7185" },
  violet: { label: "Violet", light: "#6d28d9", dark: "#b69cff" },
  slate: { label: "Slate", light: "#334155", dark: "#cbd5e1" },
};

/**
 * A second colour for each accent, so buttons and the header strip can be a gradient instead of a flat fill.
 * Every colour is dark enough for white text in light mode and light enough for dark text in dark mode,
 * and tests/design.test.ts checks the text contrast on it, so a gradient button is as readable as a flat one.
 */
export const accentPartners: Record<ThemeSettings["accent"], { light: string; dark: string }> = {
  blue: { light: "#6d28d9", dark: "#b69cff" },
  teal: { light: "#1d4ed8", dark: "#7aa2ff" },
  orange: { light: "#be123c", dark: "#fb7185" },
  rose: { light: "#6d28d9", dark: "#b69cff" },
  violet: { light: "#1d4ed8", dark: "#7aa2ff" },
  slate: { light: "#0f766e", dark: "#4fd1c5" },
};
export const themeMap = Object.fromEntries(themes.map((t) => [t.id, t])) as Record<ThemeId, ThemeDefinition>;

/**
 * The colours of a section's background, as the CSS variables the portfolio already uses, so everything inside the
 * section (text, cards, chips, buttons, links) follows. Built from the theme's own palette, never from free colours.
 * `plain` returns null: the section keeps the page colours. tests/design.test.ts checks the contrast of every
 * theme, mode, accent and background, so each option is readable.
 */
export function bandPalette(settings: ThemeSettings, background: (typeof designBackgrounds)[number]): Record<string, string> | null {
  if (background === "plain") return null;
  const t = themeMap[settings.id] ?? themes[0];
  const dark = settings.mode === "dark";
  const page = dark ? t.dark : t.light;
  const accent = accents[settings.accent] ?? accents.blue;
  const a = dark ? accent.dark : accent.light;
  const onA = dark ? "#0b0b0b" : "#ffffff";
  // A gentle wash. In light mode it is mixed into white, so it never darkens the page under the accent-coloured
  // links; in dark mode it is mixed into the page, because the dark accents are light colours and show up.
  if (background === "tint") {
    const bg = dark ? mix(a, page["--pf-bg"], 0.1) : mix(a, "#ffffff", 0.05);
    return { "--pf-bg": bg, "--pf-soft-bg": mix(a, bg, 0.14) };
  }
  if (background === "accent") {
    const border = mix(onA, a, 0.3);
    // Cards, chips and soft buttons move away from the text colour (darker under white text, lighter under dark
    // text), which keeps their contrast higher than the band's own.
    const away = dark ? "#ffffff" : "#000000";
    return {
      "--pf-bg": a,
      "--pf-fg": onA,
      "--pf-muted": mix(onA, a, 0.92),
      "--pf-card": mix(away, a, dark ? 0.3 : 0.2),
      "--pf-border": border,
      "--pf-card-border": page["--pf-card-border"] === "0" ? "0" : `1px solid ${border}`,
      "--pf-card-shadow": "none",
      "--pf-chip-bg": mix(away, a, dark ? 0.4 : 0.28),
      "--pf-chip-fg": onA,
      "--pf-soft-bg": mix(away, a, dark ? 0.3 : 0.2),
      "--pf-accent": onA,
      "--pf-accent-2": onA,
      "--pf-accent-fg": a,
    };
  }
  // contrast: the theme's own palette for the opposite mode.
  const other = dark ? t.light : t.dark;
  const a2 = dark ? accent.light : accent.dark;
  const partner = accentPartners[settings.accent] ?? accentPartners.blue;
  return { ...other, "--pf-soft-bg": mix(a2, other["--pf-bg"], 0.14), "--pf-accent": a2, "--pf-accent-2": dark ? partner.light : partner.dark, "--pf-accent-fg": dark ? "#ffffff" : "#0b0b0b" };
}

const FONT_BY_KEY: Record<string, string> = { sans: FONT_SANS, serif: FONT_SERIF, display: FONT_DISPLAY, mono: FONT_MONO };
/** The direction a theme names, when it is a registered one. An unknown id is ignored, so the theme is drawn as it is. */
function directionOf(settings: Pick<ThemeSettings, "direction">) {
  return settings.direction && Object.hasOwn(directionTokens, settings.direction) ? directionTokens[settings.direction] : null;
}
/** The motion preset in force: the one the theme names, else the direction's own, and only if it is registered. */
export function motionOf(settings: Pick<ThemeSettings, "direction" | "motion">): string | null {
  const id = settings.motion && motionIds.includes(settings.motion) ? settings.motion : directionOf(settings)?.motion;
  return id && motionIds.includes(id) ? id : null;
}
/** The attributes the page root carries for a direction and a motion preset; the stylesheet's motion and picture rules key on them. Empty for a theme with neither. */
export function themeAttrs(settings: Pick<ThemeSettings, "direction" | "motion">): Record<string, string> {
  const dir = directionOf(settings);
  const motion = motionOf(settings);
  return { ...(dir ? { "data-direction": settings.direction as string } : {}), ...(dir && dir.image.radius !== "inherit" ? { "data-img-radius": "" } : {}), ...(motion ? { "data-motion": motion } : {}) };
}
export function themeStyle(settings: ThemeSettings): CSSProperties {
  const t = themeMap[settings.id] ?? themes[0];
  const dir = directionOf(settings);
  const mode = settings.mode === "dark" ? t.dark : t.light;
  const accent = accents[settings.accent] ?? accents.blue;
  const a = settings.mode === "dark" ? accent.dark : accent.light;
  return {
    ...t.tokens,
    ...mode,
    // A direction's page tokens come after the theme's and the mode's. None of them is a colour, so contrast is unchanged.
    ...(dir ? dir.tokens : {}),
    ...(dir ? { "--pf-img-filter": dir.image.filter, "--pf-img-frame": dir.image.frame, ...(dir.image.radius !== "inherit" ? { "--pf-img-radius": dir.image.radius } : {}) } : {}),
    "--pf-accent": a,
    "--pf-accent-2": (accentPartners[settings.accent] ?? accentPartners.blue)[settings.mode === "dark" ? "dark" : "light"],
    "--pf-accent-fg": settings.mode === "dark" ? "#0b0b0b" : "#ffffff",
    "--pf-soft-bg": mix(a, mode["--pf-bg"], 0.14),
    "--pf-font-heading": dir?.headingFont ? FONT_BY_KEY[dir.headingFont] ?? t.fonts.heading : t.fonts.heading,
    "--pf-font-body": t.fonts.body,
    "--pf-font-chip": t.fonts.chip,
    "--pf-font-mono": FONT_MONO,
  } as CSSProperties;
}
