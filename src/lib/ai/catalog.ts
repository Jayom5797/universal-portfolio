import { blockDefinitions, type Field } from "@/blocks/definitions";
import { menuText } from "@/lib/skills/assemble.mjs";
import { compatibleVariants, skillForSection } from "@/lib/skills/selector";
import { presets } from "@/lib/presets";
import { accentIds, themeIds, type PortfolioDoc } from "@/lib/schema";
import { themeMap } from "@/lib/themes";

/** Describes one field list compactly, e.g. `items[] { title, methods: string[], image: asset(image) }`. */
function describeFields(fields: Field[]): string {
  return fields.map((f) => {
    switch (f.kind) {
      case "list": return `${f.name}[] (max ${f.max}) { ${describeFields(f.fields)} }`;
      case "tags": return `${f.name}: string[]`;
      case "asset": return `${f.name}: asset(${f.accept})`;
      case "boolean": return `${f.name}: boolean`;
      case "number": return `${f.name}: number`;
      case "select": return `${f.name}: ${f.options.map((o) => JSON.stringify(o.value)).join("|")}`;
      case "url": return `${f.name}: url`;
      default: return `${f.name}: string`;
    }
  }).join(", ");
}

/** Facet catalog generated from the registry, so new facet types reach the model automatically. */
export function facetCatalog(types?: readonly string[]): string {
  return blockDefinitions.filter((d) => !types || types.includes(d.type)).map((d) => `- ${d.type} ("${d.label}"): ${d.description} Fields: ${describeFields(d.fields)}`).join("\n");
}

/** The layout menus of some section types, for the operation that sets a layout. Only those types' menus, never the whole catalog. */
export function layoutCatalog(types: readonly string[]): string {
  const menus = types.flatMap((type) => {
    const skill = skillForSection(type);
    const menu = compatibleVariants({ section: type });
    return skill && menu.length ? [menuText(type, menu, skill.fallbackVariant ?? menu[0].id)] : [];
  });
  return menus.length ? `Layouts (for set_layout; the facet keeps its content). Facet type in the menu title:\n${menus.join("\n")}` : "";
}
/** The names of every facet type, for a reply that only needs to say what can be added. */
export function facetTypeList(): string {
  return blockDefinitions.map((d) => `${d.type} (${d.label})`).join(", ");
}
export function templateCatalog(): string {
  return presets.map((p) => `- ${p.id} ("${p.name}"): for ${p.audience}. Facets: ${p.sections.map((s) => s.type).join(", ")}. Default theme ${p.theme.id}/${p.theme.mode}.`).join("\n");
}

export function themeCatalog(): string {
  return `${themeIds.map((t) => `${t} (${themeMap[t].description})`).join("; ")}. Modes: light, dark. Accents: ${accentIds.join(", ")}.`;
}

/**
 * Readable facet handles for the model ("education-1", "experience-1"). UUIDs look alike and small models
 * mix them up; a handle carries the facet type, so a wrong reference is much less likely.
 */
export function facetHandles(doc: PortfolioDoc): { toHandle: Map<string, string>; toId: Map<string, string> } {
  const count = new Map<string, number>();
  const toHandle = new Map<string, string>();
  const toId = new Map<string, string>();
  for (const b of doc.blocks) {
    const n = (count.get(b.type) ?? 0) + 1;
    count.set(b.type, n);
    const h = `${b.type}-${n}`;
    toHandle.set(b.id, h);
    toId.set(h, b.id);
  }
  return { toHandle, toId };
}

/** A facet's content without its words: how many entries each list has and which text fields are filled. For facets a request is not about. */
function outline(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  return Object.fromEntries(Object.entries(data as Record<string, unknown>).map(([k, v]) => [k, Array.isArray(v) ? `${v.length} entries` : typeof v === "string" ? (v ? "filled" : "empty") : v && typeof v === "object" ? "filled" : v]));
}
/** The current document as compact JSON the model can reference by facet handle. Long text is trimmed. */
export function docForModel(doc: PortfolioDoc, focus?: ReadonlySet<string>): string {
  const { toHandle } = facetHandles(doc);
  const trim = (v: unknown): unknown => {
    if (typeof v === "string") return v.length > 600 ? `${v.slice(0, 600)}…` : v;
    if (Array.isArray(v)) return v.slice(0, 24).map(trim);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x)]));
    return v;
  };
  return JSON.stringify({
    presetId: doc.presetId,
    isDemo: doc.isDemo,
    theme: doc.theme,
    profile: trim(doc.profile),
    facets: doc.blocks.map((b, i) => ({ id: toHandle.get(b.id), position: i, type: b.type, title: b.title, visible: b.visible, data: !focus || focus.has(b.id) ? trim(b.data) : outline(b.data), ...(b.design?.variant ? { layout: b.design.variant } : {}) })),
  });
}
