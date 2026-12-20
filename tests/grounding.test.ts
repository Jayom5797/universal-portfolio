import { describe, expect, it } from "vitest";
import { groundOps } from "@/lib/ai/grounding";

const said = "I studied a PhD in Atmospheric Science at Himalayan University (2019 - 2024). I work as a Postdoctoral Researcher at Institute for Earth Systems.";

describe("grounding guard", () => {
  it("keeps entries whose facts the user gave", () => {
    const r = groundOps([{ op: "add_facet", facetType: "experience", data: { items: [{ role: "Postdoctoral Researcher", org: "Institute for Earth Systems", start: "2024" }] } }], said, new Map());
    expect(r.kept).toHaveLength(1);
  });

  it("drops a role the user never stated, even at a real organisation", () => {
    const r = groundOps([{ op: "add_facet", facetType: "experience", data: { items: [{ role: "PhD Researcher", org: "Himalayan University" }] } }], said, new Map());
    expect(r.kept).toHaveLength(0);
    expect(r.dropped[0].message).toContain("PhD Researcher");
  });

  it("drops invented numbers in any text", () => {
    const r = groundOps([{ op: "set_profile", profile: { bio: "Improved model accuracy by 35% over 3 years." } }], said, new Map());
    expect(r.kept).toHaveLength(0);
    const ok = groundOps([{ op: "set_profile", profile: { bio: "Completed a PhD between 2019 and 2024." } }], said, new Map());
    expect(ok.kept).toHaveLength(1);
  });

  it("checks updates by the type of the facet they target", () => {
    const types = new Map([["f1", "publications"]]);
    const r = groundOps([{ op: "update_facet", facetId: "f1", data: { items: [{ title: "A paper nobody mentioned" }] } }], said, types);
    expect(r.kept).toHaveLength(0);
  });

  it("accepts a reworded achievement built from stated facts, but not invented ones", () => {
    const resume = "Experience: Approximately 26 years. Personnel supervised: 45–50. Injection moulding plant.";
    const ok = groundOps([{ op: "add_facet", facetType: "achievements", data: { items: [{ title: "26 years of experience in injection moulding" }, { title: "Supervised 45–50 personnel" }] } }], resume, new Map());
    expect(ok.kept).toHaveLength(1);
    const bad = groundOps([{ op: "add_facet", facetType: "achievements", data: { items: [{ title: "Won national award for plant efficiency" }] } }], resume, new Map());
    expect(bad.kept).toHaveLength(0);
  });

  it("drops summaries padded with claims the user never made", () => {
    const resume = "Injection moulding professional with approximately 26 years of industrial experience, progressing from machine operator to shift in-charge, production manager and plant in-charge. Experienced in mould setting and machine changeovers.";
    const fluff = groundOps([{ op: "set_profile", profile: { bio: "Dedicated professional consistently driving operational excellence, ensuring compliance with safety and quality standards and implementing process improvements to reduce waste." } }], resume, new Map());
    expect(fluff.kept).toHaveLength(0);
    const faithful = groundOps([{ op: "set_profile", profile: { bio: "Injection moulding professional with about 26 years of industrial experience, from machine operator to plant in-charge, experienced in mould setting and changeovers." } }], resume, new Map());
    expect(faithful.kept).toHaveLength(1);
  });

  it("does not block style or layout changes", () => {
    const r = groundOps([{ op: "set_theme", theme: { id: "minimal", mode: "dark" } }, { op: "move_facet", facetId: "x", position: 2 }], said, new Map());
    expect(r.kept).toHaveLength(2);
  });
});
