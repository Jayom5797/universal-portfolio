import { describe, expect, it } from "vitest";
import { contrast, hexToRgb, luminance, mix } from "@/lib/color";
import { DEFAULT_DESIGN, ctaHref, ctaTargets, designAttrs, designOf, sameDesign } from "@/lib/design";
import { blockBase, designBackgrounds, themeIds, accentIds, type ThemeSettings } from "@/lib/schema";
import { bandPalette, themeStyle } from "@/lib/themes";

const MODES = ["light", "dark"] as const;

/** The colours a section really gets: the theme's variables with the band's overrides on top. */
function palette(settings: ThemeSettings, background: (typeof designBackgrounds)[number]) {
  const p = { ...(themeStyle(settings) as Record<string, string>), ...(bandPalette(settings, background) ?? {}) };
  const get = (k: string) => p[k] as string;
  return { bg: get("--pf-bg"), fg: get("--pf-fg"), muted: get("--pf-muted"), card: get("--pf-card"), chipBg: get("--pf-chip-bg"), chipFg: get("--pf-chip-fg"), softBg: get("--pf-soft-bg"), accent: get("--pf-accent"), accent2: get("--pf-accent-2"), onAccent: get("--pf-accent-fg") };
}

const combos = themeIds.flatMap((id) => MODES.flatMap((mode) => accentIds.map((accent) => ({ id, mode, accent } as ThemeSettings))));

describe("colour helpers", () => {
  it("mixes like CSS color-mix in srgb", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#ff0000", "#0000ff", 1)).toBe("#ff0000");
    expect(mix("#ff0000", "#0000ff", 0)).toBe("#0000ff");
  });
  it("measures contrast like WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrast("#777777", "#ffffff")).toBeGreaterThan(4.4);
    expect(contrast("#777777", "#ffffff")).toBeLessThan(4.6);
    expect(luminance("#fff")).toBeCloseTo(1, 5);
  });
  it("reads short and long hex and refuses anything else", () => {
    expect(hexToRgb("#fff")).toEqual([255, 255, 255]);
    expect(hexToRgb("#1d4ed8")).toEqual([29, 78, 216]);
    expect(hexToRgb("blue")).toBeNull();
    expect(hexToRgb("var(--x)")).toBeNull();
  });
});

describe("every design background is readable", () => {
  const failures: string[] = [];
  let checked = 0;
  for (const settings of combos) {
    for (const bg of designBackgrounds) {
      const c = palette(settings, bg);
      const name = `${settings.id}/${settings.mode}/${settings.accent}/${bg}`;
      const need = (what: string, a: string, b: string, min = 4.5) => {
        checked++;
        const r = contrast(a, b);
        if (r < min) failures.push(`${name}: ${what} ${r.toFixed(2)} (needs ${min})`);
      };
      need("text on the section", c.fg, c.bg);
      need("muted text on the section", c.muted, c.bg);
      need("text on a card", c.fg, c.card);
      need("muted text on a card", c.muted, c.card);
      need("chip text", c.chipFg, c.chipBg);
      need("accent text and links on the section", c.accent, c.bg);
      need("solid button text", c.onAccent, c.accent);
      need("outline button text", c.accent, c.bg);
      need("soft button text", c.fg, c.softBg);
      need("gradient button text, second colour", c.onAccent, c.accent2);
      need("gradient button text, middle of the gradient", c.onAccent, mix(c.accent, c.accent2, 0.5));
    }
  }
  it("passes WCAG AA (4.5:1) for text, cards, chips, links and all three button styles and the gradient buttons in every theme, mode, accent and background", () => {
    expect(checked).toBe(combos.length * designBackgrounds.length * 11);
    expect(failures.slice(0, 30)).toEqual([]);
  });
});

describe("band palettes", () => {
  const s: ThemeSettings = { id: "minimal", mode: "light", accent: "blue" };
  it("plain changes nothing", () => {
    expect(bandPalette(s, "plain")).toBeNull();
  });
  it("tint moves the background a little, and the soft button colour with it", () => {
    const t = bandPalette(s, "tint")!;
    expect(Object.keys(t).sort()).toEqual(["--pf-bg", "--pf-soft-bg"]);
    expect(contrast(t["--pf-bg"], "#ffffff")).toBeLessThan(1.3);
  });
  it("accent uses the accent as the background and flips accent and its text colour", () => {
    const t = bandPalette(s, "accent")!;
    expect(t["--pf-bg"]).toBe("#1d4ed8");
    expect(t["--pf-accent"]).toBe("#ffffff");
    expect(t["--pf-accent-fg"]).toBe("#1d4ed8");
  });
  it("contrast is the opposite mode of the same theme", () => {
    const light = bandPalette(s, "contrast")!;
    expect(light["--pf-bg"]).toBe("#0f0f12");
    const dark = bandPalette({ ...s, mode: "dark" }, "contrast")!;
    expect(dark["--pf-bg"]).toBe("#ffffff");
  });
  it("never writes anything but theme variables", () => {
    for (const settings of combos.slice(0, 12)) for (const bg of designBackgrounds) for (const k of Object.keys(bandPalette(settings, bg) ?? {})) expect(k).toMatch(/^--pf-[a-z0-9-]+$/);
  });
});

describe("design settings", () => {
  it("a section with no design is the default design, and says so", () => {
    expect(designOf({})).toEqual(DEFAULT_DESIGN);
    expect(sameDesign({}, { design: { ...DEFAULT_DESIGN } })).toBe(true);
    expect(sameDesign({}, { design: { ...DEFAULT_DESIGN, background: "tint" } })).toBe(false);
  });
  it("writes attributes only for what differs, so an old portfolio renders as before", () => {
    expect(designAttrs({})).toEqual({});
    expect(designAttrs({ design: { ...DEFAULT_DESIGN } })).toEqual({});
    expect(designAttrs({ design: { ...DEFAULT_DESIGN, background: "accent", spacing: "roomy", align: "center", buttonStyle: "outline", buttonShape: "pill", cardSize: "large" } })).toEqual({
      "data-band": "accent", "data-space": "roomy", "data-align": "center", "data-btn": "outline", "data-shape": "pill", "data-cards": "large",
    });
  });
  it("the hero keeps its own alignment option", () => {
    expect(designAttrs({ design: { ...DEFAULT_DESIGN, align: "center" } }, true)).toEqual({});
  });
  it("the schema fills in defaults, accepts old blocks, and refuses unknown options", () => {
    const base = { id: "a", type: "about", visible: true, title: "", data: {} };
    expect(blockBase.safeParse(base).success).toBe(true);
    const full = blockBase.parse({ ...base, design: { background: "tint" } });
    expect(full.design).toEqual({ ...DEFAULT_DESIGN, background: "tint" });
    for (const bad of [{ background: "rainbow" }, { align: "right" }, { spacing: "huge" }, { buttonShape: "star" }, { cta: { label: "x", target: "https://evil.example" } }, { cta: { label: "", target: "email" } }, { cta: { label: "x".repeat(41), target: "email" } }]) {
      expect(blockBase.safeParse({ ...base, design: bad }).success, JSON.stringify(bad)).toBe(false);
    }
  });
  it("a button can point only at the person's email or one of their links, by position", () => {
    const profile = { email: "aarav@example.com", links: [{ label: "GitHub", url: "https://github.com/aarav" }, { label: "Empty", url: "" }] };
    expect(ctaTargets(profile).map((t) => t.value)).toEqual(["email", "link:0"]);
    expect(ctaHref({ label: "Email me", target: "email" }, profile)).toBe("mailto:aarav@example.com");
    expect(ctaHref({ label: "See GitHub", target: "link:0" }, profile)).toBe("https://github.com/aarav");
    expect(ctaHref({ label: "x", target: "link:1" }, profile)).toBeNull();
    expect(ctaHref({ label: "x", target: "link:9" }, profile)).toBeNull();
    expect(ctaHref({ label: "x", target: "email" }, { email: " ", links: [] })).toBeNull();
    expect(ctaHref(null, profile)).toBeNull();
  });
});
