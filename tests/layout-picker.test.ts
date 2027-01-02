import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DesignControls } from "@/components/editor/design-controls";
import { blockDefinitions } from "@/blocks/definitions";
import { createBlock } from "@/lib/doc";
import type { Block } from "@/lib/schema";
import { ROOT } from "../scripts/lib/skills-build.mjs";

/** The manual Layout control: three layouts per section, the current one marked, and no request to any AI service. */
const render = (block: Block) => renderToStaticMarkup(createElement(DesignControls, { block, profile: { email: "a@example.com", links: [] }, hero: block.type === "hero", onChange: () => {}, onLayout: () => {} }));
const variantOf = (type: string, variant?: string): Block => {
  const b = createBlock(type);
  return variant ? { ...b, design: { background: "plain", align: "left", spacing: "regular", buttonStyle: "solid", buttonShape: "rounded", cardSize: "medium", cta: null, variant } } : b;
};

describe("the Layout control", () => {
  it("lists three layouts, with names and short descriptions, for every kind of section", () => {
    let total = 0;
    for (const def of blockDefinitions) {
      const html = render(variantOf(def.type));
      const radios = html.match(/data-layout="[^"]+"/g) ?? [];
      expect(radios, def.type).toHaveLength(3);
      total += radios.length;
      expect(html, def.type).toContain('aria-label="Layout"');
      expect(html.match(/>Default</g) ?? [], def.type).toHaveLength(1);
    }
    expect(total).toBe(60);
  });

  it("marks the layout the section has: the default, a chosen one, and the hero's older data.layout", () => {
    const selected = (html: string) => (html.match(/<button[^>]*aria-checked="true"[^>]*data-layout="([^"]+)"/) ?? [])[1];
    expect(selected(render(variantOf("projects")))).toBe("projects.card-grid");
    expect(selected(render(variantOf("projects", "projects.featured")))).toBe("projects.featured");
    const centered = { ...variantOf("hero"), data: { layout: "center" } };
    expect(selected(render(centered))).toBe("hero.centered");
    expect(selected(render({ ...centered, design: { ...variantOf("hero", "hero.statement").design! } }))).toBe("hero.statement");
    // An id that is not registered for the section is not shown as chosen.
    expect(selected(render(variantOf("projects", "projects.nope")))).toBe("projects.card-grid");
  });

  it("offers a way back to the default layout only when a layout was chosen", () => {
    expect(render(variantOf("projects"))).not.toContain("Use the default layout");
    expect(render(variantOf("projects", "projects.featured"))).toContain("Use the default layout");
  });

  it("sits in the existing Design panel, and makes no request to any AI service", () => {
    const source = readFileSync(path.join(ROOT, "src/components/editor/design-controls.tsx"), "utf8");
    expect(source).not.toMatch(/fetch\(|\/api\/ai|generateText|streamText/);
    expect(render(variantOf("about"))).toContain('data-testid="design-controls"');
    // Choosing a layout goes through the builder's own undoable design step, not the regenerate request.
    const builder = readFileSync(path.join(ROOT, "src/components/editor/builder.tsx"), "utf8");
    const setLayout = builder.slice(builder.indexOf("function setLayout("), builder.indexOf("function undo("));
    expect(setLayout).toContain("commitDesign(");
    expect(setLayout).not.toMatch(/fetch\(|\/api\//);
  });
});
