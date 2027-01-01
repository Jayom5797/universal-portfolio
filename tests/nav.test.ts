import { describe, expect, it } from "vitest";
import { createBlock } from "@/lib/doc";
import { MAX_NAV_ITEMS, pageNav, shownBlocks } from "@/lib/nav";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";

function makeDoc(email = "aarav@example.com"): PortfolioDoc {
  const base = docFromPreset("blank", false);
  return {
    ...base,
    profile: { ...base.profile, name: "Aarav Mehta", email },
    blocks: [
      createBlock("hero", ""),
      createBlock("about", "About me", { body: "I build small web apps." }),
      createBlock("skills", "", { groups: [{ name: "Languages", items: ["Go", "SQL", "Python"] }] }),
      createBlock("projects", "Projects", { items: [] }),
      createBlock("contact", "Contact", {}),
    ],
  };
}

describe("page header navigation", () => {
  it("links to the sections after the hero, named as the person named them", () => {
    const nav = pageNav(makeDoc(), false);
    expect(nav.items.map((i) => i.label)).toEqual(["About me", expect.any(String), "Projects", "Contact"]);
    expect(nav.items.every((i) => i.id.startsWith("s-"))).toBe(true);
    expect(nav.items[1].label.length).toBeGreaterThan(0);
  });
  it("the public page leaves out sections with nothing in them, the editor preview keeps them", () => {
    const doc = makeDoc();
    expect(pageNav(doc, true).items.map((i) => i.label)).not.toContain("Projects");
    expect(pageNav(doc, false).items.map((i) => i.label)).toContain("Projects");
    expect(shownBlocks(doc, true).some((b) => b.type === "projects")).toBe(false);
  });
  it("skips hidden sections and never lists the hero", () => {
    const doc = makeDoc();
    doc.blocks[1] = { ...doc.blocks[1], visible: false };
    const nav = pageNav(doc, false);
    expect(nav.items.map((i) => i.label)).not.toContain("About me");
    expect(nav.items.some((i) => i.id === `s-${doc.blocks[0].id}`)).toBe(false);
    expect(nav.topId).toBe(`s-${doc.blocks[0].id}`);
  });
  it("the header button goes to the contact section, or to the person's own email, or is left out", () => {
    const doc = makeDoc();
    expect(pageNav(doc, false).cta).toEqual({ label: "Get in touch", href: `#s-${doc.blocks[4].id}`, internal: true });
    const noContact = { ...doc, blocks: doc.blocks.filter((b) => b.type !== "contact") };
    expect(pageNav(noContact, false).cta).toEqual({ label: "Get in touch", href: "mailto:aarav@example.com", internal: false });
    const nothing = makeDoc(" ");
    nothing.blocks = nothing.blocks.filter((b) => b.type !== "contact");
    expect(pageNav(nothing, false).cta).toBeNull();
  });
  it("shows no more than the most links that fit", () => {
    const doc = makeDoc();
    doc.blocks = [createBlock("hero", ""), ...Array.from({ length: 12 }, (_, i) => createBlock("about", `Part ${i + 1}`, { body: "text" }))];
    expect(pageNav(doc, false).items).toHaveLength(MAX_NAV_ITEMS);
  });
});
