import { describe, expect, it } from "vitest";
import { lookOf, withLook } from "@/lib/look";
import { parseDoc } from "@/lib/doc";
import { planDesign } from "@/lib/skills/director";
import { contentSignature } from "@/lib/quality/checks";
import { richDoc } from "./helpers/rich-doc";
/**
 * Undo and redo of the look (theme, mode, accent, direction, motion, profession and the designs a plan sets). The editor
 * keeps a step as the look before and after, and lays it over the current document, so what was typed in between is never
 * reverted. These are the same two functions the editor's Undo and Redo call.
 */
const edit = (doc: ReturnType<typeof richDoc>, title: string) => ({ ...doc, blocks: doc.blocks.map((b, i) => (i === 1 ? { ...b, title, data: { ...b.data, body: "Typed after the change" } } : b)) });
describe("undoing a look", () => {
  const base = richDoc();
  it("restores the theme, direction, motion, profession and every section design", () => {
    const planned = planDesign(base, { choice: { direction: "luxury", motion: "rise", profession: "architect" }, saveProfession: true }).doc;
    const before = lookOf(base);
    const after = lookOf(planned);
    expect(after).not.toEqual(before);
    const undone = withLook(planned, before);
    expect(undone.theme).toEqual(base.theme);
    expect(undone.profession).toBeUndefined();
    expect(undone.blocks.map((b) => b.design)).toEqual(base.blocks.map((b) => b.design));
    const redone = withLook(undone, after);
    expect(redone).toEqual(planned);
  });
  it("leaves words typed after the change exactly as they are", () => {
    const planned = planDesign(base, { choice: { direction: "editorial" } }).doc;
    const typed = edit(planned, "My new title");
    const undone = withLook(typed, lookOf(base));
    expect(undone.blocks[1].title).toBe("My new title");
    expect(undone.blocks[1].data).toMatchObject({ body: "Typed after the change" });
    expect(undone.theme.direction).toBeUndefined();
    const redone = withLook(undone, lookOf(planned));
    expect(redone.blocks[1].title).toBe("My new title");
    expect(redone.theme.direction).toBe("editorial");
  });
  it("skips a section that was deleted in between, and keeps one that was added", () => {
    const planned = planDesign(base, { choice: { direction: "swiss" } }).doc;
    const fewer = { ...planned, blocks: planned.blocks.slice(1) };
    const undone = withLook(fewer, lookOf(base));
    expect(undone.blocks).toHaveLength(fewer.blocks.length);
    const added = { ...planned, blocks: [...planned.blocks, { ...planned.blocks[0], id: "new-one", design: undefined }] };
    expect(withLook(added, lookOf(base)).blocks.at(-1)!.id).toBe("new-one");
  });
  it("covers a theme, mode or accent change on its own", () => {
    const changed = { ...base, theme: { ...base.theme, mode: "dark" as const, accent: "rose" as const } };
    const undone = withLook(changed, lookOf(base));
    expect(undone.theme).toEqual(base.theme);
    expect(withLook(undone, lookOf(changed)).theme).toEqual(changed.theme);
  });
  it("never changes content and always yields a document the schema accepts", () => {
    const planned = planDesign(base, { choice: { direction: "cinematic", profession: "photographer" }, saveProfession: true }).doc;
    for (const d of [withLook(planned, lookOf(base)), withLook(base, lookOf(planned))]) {
      expect(contentSignature(d)).toBe(contentSignature(base));
      expect(parseDoc(d).ok).toBe(true);
    }
  });
});
