import { describe, expect, it } from "vitest";
import { applyDocOp, contextFor } from "@/lib/ai/ops";
import { needsConfirmation, turnResult } from "@/lib/ai/protocol";
import { assessCompleteness } from "@/lib/ai/completeness";
import { parseDoc } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";

const blank = () => docFromPreset("blank", false);
const upload = { key: "u/user-1/11111111-1111-1111-1111-111111111111.glb", name: "pump.glb", mime: "model/gltf-binary", size: 1000, kind: "model" };

describe("Prism AI operations", () => {
  it("adds a facet and keeps contact last", () => {
    const doc = blank();
    const r = applyDocOp(doc, { op: "add_facet", facetType: "experience", data: { items: [{ role: "Engineer", org: "Acme", start: "2022", end: "", summary: "" }] } }, contextFor(doc, []));
    expect(r.outcome.ok).toBe(true);
    expect(r.doc.blocks.map((b) => b.type)).toEqual(["hero", "about", "experience", "contact"]);
    expect(parseDoc(r.doc).ok).toBe(true);
  });

  it("rejects invalid content and leaves the document unchanged", () => {
    const doc = blank();
    const r = applyDocOp(doc, { op: "add_facet", facetType: "publications", data: { items: [{ title: "x", doi: "not a doi" }] } }, contextFor(doc, []));
    expect(r.outcome.ok).toBe(false);
    expect(r.doc).toBe(doc);
  });

  it("rejects unknown facet types and ids", () => {
    const doc = blank();
    expect(applyDocOp(doc, { op: "add_facet", facetType: "hologram" }, contextFor(doc, [])).outcome.ok).toBe(false);
    expect(applyDocOp(doc, { op: "remove_facet", facetId: "nope" }, contextFor(doc, [])).outcome.ok).toBe(false);
  });

  it("moves a facet relative to another", () => {
    const doc = blank();
    const [hero, about, contact] = doc.blocks;
    const r = applyDocOp(doc, { op: "move_facet", facetId: contact.id, afterFacetId: hero.id }, contextFor(doc, []));
    expect(r.doc.blocks.map((b) => b.id)).toEqual([hero.id, contact.id, about.id]);
  });

  it("resolves ids the model invented for facets added in the same batch", () => {
    const doc = blank();
    const ctx = contextFor(doc, [upload]);
    const a = applyDocOp(doc, { op: "add_facet", facetType: "model3d", facetId: "new-model" }, ctx);
    const b = applyDocOp(a.doc, { op: "attach_asset", facetId: "new-model", field: "model", assetKey: upload.key }, ctx);
    expect(b.outcome.ok).toBe(true);
    expect((b.doc.blocks.find((x) => x.type === "model3d")!.data as { model: { key: string } }).model.key).toBe(upload.key);
  });

  it("refuses files that are not the user's uploads", () => {
    const doc = blank();
    const ctx = contextFor(doc, []);
    const a = applyDocOp(doc, { op: "add_facet", facetType: "model3d", facetId: "m" }, ctx);
    const b = applyDocOp(a.doc, { op: "attach_asset", facetId: "m", field: "model", assetKey: "u/someone-else/x.glb" }, ctx);
    expect(b.outcome.ok).toBe(false);
    // Asset references hidden inside data are dropped too.
    const c = applyDocOp(doc, { op: "add_facet", facetType: "gallery", data: { items: [{ image: { key: "u/other/p.png", name: "p.png", mime: "image/png", size: 1 }, caption: "x" }] } }, ctx);
    expect(c.outcome.ok).toBe(true);
    expect((c.doc.blocks.find((x) => x.type === "gallery")!.data as { items: { image: unknown }[] }).items[0].image).toBeNull();
  });

  it("checks that a file fits the field (a model is not an image)", () => {
    const doc = docFromPreset("developer", false);
    const projects = doc.blocks.find((b) => b.type === "projects")!;
    const ctx = contextFor(doc, [upload]);
    const withItem = applyDocOp(doc, { op: "update_facet", facetId: projects.id, data: { items: [{ title: "Pump" }] } }, ctx);
    const r = applyDocOp(withItem.doc, { op: "attach_asset", facetId: projects.id, field: "items.0.image", assetKey: upload.key }, ctx);
    // Never stored in the image field; it is redirected to a 3D model facet (next test).
    const p = r.doc.blocks.find((b) => b.id === projects.id)!.data as { items: { image: unknown }[] };
    expect(p.items[0].image).toBeNull();
  });

  it("puts a 3D model aimed at a project image into a 3D model facet named after the project", () => {
    const doc = docFromPreset("developer", false);
    const projects = doc.blocks.find((b) => b.type === "projects")!;
    const ctx = contextFor(doc, [upload]);
    const withItem = applyDocOp(doc, { op: "update_facet", facetId: projects.id, data: { items: [{ title: "Pump housing" }] } }, ctx);
    const r = applyDocOp(withItem.doc, { op: "attach_asset", facetId: projects.id, field: "items.0.image", assetKey: upload.key }, ctx);
    expect(r.outcome.ok).toBe(true);
    const m = r.doc.blocks.find((b) => b.type === "model3d")!;
    expect(m.title).toBe("Pump housing");
    expect(r.doc.blocks.indexOf(m)).toBe(r.doc.blocks.indexOf(r.doc.blocks.find((b) => b.type === "projects")!) + 1);
  });

  it("rejects duplicate facets the model re-adds", () => {
    let doc = blank();
    const ctx = contextFor(doc, []);
    const data = { items: [{ role: "Engineer", org: "Acme" }] };
    doc = applyDocOp(doc, { op: "add_facet", facetType: "experience", data }, ctx).doc;
    const again = applyDocOp(doc, { op: "add_facet", facetType: "experience", data }, ctx);
    expect(again.outcome.ok).toBe(false);
    expect(again.doc.blocks.filter((b) => b.type === "experience")).toHaveLength(1);
  });

  it("applies a template without losing content", () => {
    let doc = blank();
    const ctx = contextFor(doc, []);
    doc = applyDocOp(doc, { op: "update_facet", facetId: doc.blocks[1].id, data: { body: "My story" } }, ctx).doc;
    const r = applyDocOp(doc, { op: "apply_template", presetId: "research" }, ctx);
    expect(r.outcome.ok).toBe(true);
    expect(r.doc.presetId).toBe("research");
    expect(r.doc.blocks.some((b) => b.type === "about" && (b.data as { body: string }).body === "My story")).toBe(true);
    expect(r.doc.blocks.some((b) => b.type === "publications")).toBe(true);
  });

  it("only takes profile fields and ignores others", () => {
    const doc = blank();
    const r = applyDocOp(doc, { op: "set_profile", profile: { name: "Asha", phone: "+91 99999" } }, contextFor(doc, []));
    expect(r.outcome.ok).toBe(true);
    expect(r.doc.profile.name).toBe("Asha");
    expect(JSON.stringify(r.doc)).not.toContain("99999");
  });

  it("asks for confirmation before destructive, publishing and contact-detail changes", () => {
    expect(needsConfirmation({ op: "remove_facet", facetId: "x" })).not.toBeNull();
    expect(needsConfirmation({ op: "publish" })).not.toBeNull();
    expect(needsConfirmation({ op: "set_profile", profile: { email: "a@b.co" } })).not.toBeNull();
    expect(needsConfirmation({ op: "set_profile", profile: { name: "A" } })).toBeNull();
    expect(needsConfirmation({ op: "move_facet", facetId: "x", position: 0 })).toBeNull();
  });

  it("parses a model answer with defaults for missing lists", () => {
    const r = turnResult.safeParse({ reply: "Hi" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.operations).toEqual([]);
  });

  it("scores completeness from the document", () => {
    expect(assessCompleteness(blank()).score).toBeLessThan(40);
    expect(assessCompleteness(docFromPreset("developer", true)).gaps.some((g) => g.id === "demo")).toBe(true);
  });
});

import { oneQuestion } from "@/lib/ai/protocol";
describe("one question per turn", () => {
  it("keeps statements and the first question only", () => {
    expect(oneQuestion("I added your roles. Do you have a GitHub profile? Also, any live links? And a photo?")).toBe("I added your roles. Do you have a GitHub profile?");
    expect(oneQuestion("Done. Which template do you like?")).toBe("Done. Which template do you like?");
    expect(oneQuestion("No questions here.")).toBe("No questions here.");
  });
});

import { normalizeTurn } from "@/lib/ai/protocol";
describe("turn shaping", () => {
  it("appends the top missing question when the reply asks nothing", () => {
    const { result } = normalizeTurn({ reply: "I added your roles.", quickReplies: ["Yes", "Skip"], missing: [{ topic: "projects", question: "Do you have a project to show?" }, { topic: "photo", question: "A photo?" }] });
    expect(result.reply).toBe("I added your roles. Do you have a project to show?");
  });
  it("merges a second skills facet into the first", () => {
    let doc = docFromPreset("blank", false);
    const ctx = contextFor(doc, []);
    doc = applyDocOp(doc, { op: "add_facet", facetType: "skills", data: { groups: [{ name: "Skills", items: ["ABS", "PP"] }] } }, ctx).doc;
    const r = applyDocOp(doc, { op: "add_facet", facetType: "skills", data: { groups: [{ name: "Skills", items: ["PP", "Nylon"] }] } }, ctx);
    expect(r.outcome.ok).toBe(true);
    expect(r.doc.blocks.filter((b) => b.type === "skills")).toHaveLength(1);
    expect((r.doc.blocks.find((b) => b.type === "skills")!.data as { groups: { items: string[] }[] }).groups[0].items).toEqual(["ABS", "PP", "Nylon"]);
  });
});

import { avoidRepeat } from "@/lib/ai/protocol";
describe("no repeated questions", () => {
  const base = { operations: [], quickReplies: ["Skip"], templateSuggestions: [], profession: null };
  it("replaces a repeated question with the next missing topic", () => {
    const r = avoidRepeat({ ...base, reply: "Your foundation is set. Would you like to add any projects or work samples to showcase your work?", missing: [{ topic: "projects", question: "Would you like to add projects?" }, { topic: "photo", question: "Do you have a profile photo to add?" }] },
      ["Next, would you like to add any projects, case studies, or work samples to showcase your work?"]);
    expect(r.reply).toBe("Your foundation is set. Do you have a profile photo to add?");
  });
  it("ends with a closing line when nothing new is left", () => {
    const r = avoidRepeat({ ...base, reply: "Would you like to add projects or work samples?", missing: [] }, ["Would you like to add any projects or work samples?"]);
    expect(r.reply).toContain("Your draft is ready");
    expect(r.reply).not.toContain("?");
  });
  it("keeps a new question", () => {
    const r = avoidRepeat({ ...base, reply: "Do you have a profile photo?", missing: [] }, ["Would you like to add projects?"]);
    expect(r.reply).toBe("Do you have a profile photo?");
  });
});
