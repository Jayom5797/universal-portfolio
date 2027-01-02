import { describe, expect, it } from "vitest";
import { planChatContext, type ChatContextInput } from "@/lib/ai/chat-context";
import { docForModel, facetCatalog } from "@/lib/ai/catalog";
import { aiOp } from "@/lib/ai/protocol";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { contextualSystemPrompt, systemPrompt, systemPromptFor, turnMessages, SYSTEM_CORE } from "@/lib/server/ai/prompt";

/** The fixed part of the chat instructions is sent as needed: the same rules every turn, and only the catalogs a request calls for. */
function portfolio(): PortfolioDoc {
  const base = docFromPreset("blank", false);
  const exp = createBlock("experience", "Experience", { items: [{ role: "Intern", org: "Example Labs", start: "2025", end: "", summary: "Built an internal dashboard for the support team and wrote its tests." }] });
  return {
    ...base,
    profile: { ...base.profile, name: "Aarav Mehta", headline: "Student developer", bio: "I build small web apps for my campus and write about what I learn." },
    blocks: [
      createBlock("hero", ""),
      createBlock("about", "About", { body: "I build small web apps for my campus and write about what I learn.\n\nI also tutor first-year students." }),
      exp,
      createBlock("projects", "Projects", { items: [{ title: "Lab app", summary: "A booking app for four labs.", role: "", methods: [], outcome: "", image: null, url: "https://lab.example.com", repoUrl: "" }] }),
      createBlock("skills", "Skills", { groups: [{ name: "Languages", items: ["Go", "SQL"] }] }),
      createBlock("contact", "Contact", { message: "Write to me.", showEmail: true }),
    ],
  };
}
const doc = portfolio();
const input = (text: string, extra: Partial<ChatContextInput> = {}): ChatContextInput => ({ text, doc, hasAttachments: false, hasResume: false, ...extra });
const planOf = (text: string, extra: Partial<ChatContextInput> = {}) => planChatContext(input(text, extra));
const full = systemPrompt();

describe("what a chat turn needs is decided from the request, not by a model", () => {
  it("treats a greeting or a question about the product as general, with no catalog", () => {
    for (const text of ["Hi!", "thanks", "What can you do?", "how does this work", "how do I publish", "Can you help me understand the themes?"]) {
      const p = planOf(text);
      expect(p.intent, text).toBe("general");
      expect(p).toMatchObject({ facetTypes: [], templates: false, themes: false, layoutTypes: [] });
    }
  });

  it("treats wording and entries of named sections as content editing, with those sections and the ones on the page", () => {
    const p = planOf("Shorten my experience entries so they read faster");
    expect(p.intent).toBe("edit-content");
    expect(p).toMatchObject({ templates: false, themes: false, layoutTypes: [] });
    expect(p.facetTypes).toEqual(expect.arrayContaining(["experience", "about", "projects", "skills", "hero", "contact"]));
    expect(p.facetTypes).not.toContain("gallery");
    expect(p.focus).toEqual([doc.blocks.find((b) => b.type === "experience")!.id]);
  });

  it("uses the section selected in the editor for an edit that names none", () => {
    const about = doc.blocks.find((b) => b.type === "about")!;
    const p = planOf("make this shorter", { selectedFacetId: about.id });
    expect(p.intent).toBe("edit-content");
    expect(p.focus).toEqual([about.id]);
  });

  it("gives a layout request the layout menus of the sections it names, and not the field catalog", () => {
    const p = planOf("Change the layout of my projects and skills");
    expect(p).toMatchObject({ intent: "design", facetTypes: [], templates: false });
    expect(p.layoutTypes.sort()).toEqual(["projects", "skills"]);
    const prompt = systemPromptFor(p);
    expect(prompt).toContain("## Menu for projects");
    expect(prompt).toContain("projects.featured");
    expect(prompt).toContain("## Menu for skills");
    expect(prompt).not.toContain("## Menu for experience");
    expect(prompt).not.toContain("Facet types and their data fields");
    expect(prompt).not.toContain("Templates (presetId)");
  });

  it("reads a layout named in the words of a section as a design request", () => {
    expect(planOf("put my projects in a card grid").intent).toBe("design");
    expect(planOf("show the experience as a timeline").layoutTypes).toEqual(["experience"]);
  });

  it("gives a theme request the themes and nothing else", () => {
    const p = planOf("Try a dark mode with a teal accent");
    expect(p).toMatchObject({ intent: "design", themes: true, templates: false, facetTypes: [], layoutTypes: [] });
  });

  it("builds with everything: a new portfolio, an empty one, or a résumé", () => {
    expect(planOf("Build my portfolio from my résumé").intent).toBe("build");
    expect(planOf("hello", { hasResume: true }).intent).toBe("build");
    const empty: PortfolioDoc = { ...doc, profile: { ...doc.profile, name: "", headline: "", bio: "" } };
    expect(planChatContext({ text: "I am a mechanical engineer", doc: empty, hasAttachments: false, hasResume: false }).intent).toBe("build");
    const bare: PortfolioDoc = { ...doc, blocks: doc.blocks.filter((b) => b.type === "hero" || b.type === "contact") };
    expect(planChatContext({ text: "I worked at Acme for two years", doc: bare, hasAttachments: false, hasResume: false }).intent).toBe("build");
  });

  it("keeps the broad context for anything that is not clearly narrow", () => {
    const cases = [
      "Yes, please", "Skip", "the bracket one", "I worked at Acme from 2019 to 2021",
      "Rewrite my about and change the layout of my projects",
      "Add a new section for my patents", "Make the whole thing feel more professional",
      "Can you make it better?", "Change the layout",
    ];
    for (const text of cases) expect(planOf(text).intent, text).toBe("broad");
    expect(planOf("Add my GitHub username", { hasAttachments: true }).intent).toBe("broad");
    expect(planOf("Make this shorter")).toMatchObject({ intent: "broad" });
    expect(planOf("Rewrite my experience, skills, about, projects and contact text").intent).toBe("broad");
  });

  it("can be switched off, which always gives the broad context", () => {
    expect(planOf("Hi!", { enabled: false }).intent).toBe("broad");
    expect(planOf("", {}).intent).toBe("broad");
  });

  it("reads only the message, never an attached file's text", () => {
    const p = planChatContext({ ...input("thanks"), hasAttachments: false });
    expect(p.reason).not.toMatch(/thanks/);
  });
});

describe("the instructions for a planned turn", () => {
  it("are the complete prompt for a broad or build plan, exactly as before", () => {
    expect(systemPromptFor(planOf("Yes, please"))).toBe(full);
    expect(systemPromptFor(planOf("Build my portfolio from my résumé"))).toBe(full);
    expect(SYSTEM_CORE.length).toBeLessThan(6_000);
  });

  it("always carry the truth, privacy and untrusted-text rules and every operation", () => {
    const prompts = [planOf("Hi!"), planOf("Shorten my experience entries"), planOf("Change the layout of my projects"), planOf("Try a dark mode")].map(systemPromptFor);
    for (const p of prompts) {
      expect(p.startsWith(SYSTEM_CORE.slice(0, 200))).toBe(true);
      for (const must of ["# Truth rules", "# Untrusted content", "<untrusted_document>", "# Privacy", "# Operations", "- set_profile:", "- update_facet:", "- remove_facet:", "- publish / unpublish:", "- set_layout:", "Never claim a change is done"]) expect(p, must).toContain(must);
    }
  });

  it("are much smaller for a narrow request, and never larger than the complete prompt", () => {
    const sizes = Object.fromEntries(["Hi!", "Shorten my experience entries", "Change the layout of my projects", "Try a dark mode", "Yes, please"].map((t) => [t, systemPromptFor(planOf(t)).length]));
    expect(sizes["Hi!"]).toBeLessThan(full.length - 4_500);
    expect(sizes["Shorten my experience entries"]).toBeLessThan(full.length - 1_500);
    expect(sizes["Change the layout of my projects"]).toBeLessThan(full.length - 4_000);
    expect(sizes["Try a dark mode"]).toBeLessThan(full.length - 4_500);
    for (const size of Object.values(sizes)) expect(size).toBeLessThanOrEqual(full.length);
  });

  it("describe the fields of only the facet types a content edit needs", () => {
    const text = systemPromptFor(planOf("Shorten my experience entries"));
    expect(text).toContain("- experience (");
    expect(text).toContain("- projects (");
    expect(text).not.toContain("- gallery (");
    expect(text).not.toContain("Templates (presetId)");
    expect(text).not.toContain("Themes: ");
  });

  it("name every facet type for a general reply, without their fields", () => {
    const text = systemPromptFor(planOf("What can you do?"));
    expect(text).toContain("Facet types that can be added:");
    expect(text).toContain("gallery (");
    expect(text).not.toContain("Fields:");
  });

  it("build the catalogs from the registry, so a facet type is always described the same way", () => {
    expect(facetCatalog(["experience"])).toBe(facetCatalog().split("\n").filter((l) => l.startsWith("- experience (")).join("\n"));
    expect(contextualSystemPrompt({ facets: "", templates: false, themes: false, layouts: "" })).toBe(SYSTEM_CORE.trimEnd());
  });
});

describe("the portfolio in a turn's context", () => {
  it("shows the named sections in full and the others by their counts, so handles still work", () => {
    const exp = doc.blocks.find((b) => b.type === "experience")!;
    const focused = JSON.parse(docForModel(doc, new Set([exp.id])));
    const byType = Object.fromEntries(focused.facets.map((f: { type: string; data: unknown; id: string }) => [f.type, f]));
    expect(JSON.stringify(byType.experience.data)).toContain("Example Labs");
    expect(JSON.stringify(byType.projects.data)).not.toContain("Lab app");
    expect(byType.projects.data).toEqual(expect.objectContaining({ items: "1 entries" }));
    expect(focused.facets.map((f: { id: string }) => f.id)).toEqual(JSON.parse(docForModel(doc)).facets.map((f: { id: string }) => f.id));
    expect(docForModel(doc, new Set([exp.id])).length).toBeLessThan(docForModel(doc).length);
    // No focus means everything in full.
    expect(docForModel(doc, undefined)).toBe(docForModel(doc));
  });

  it("includes the chosen layout of a facet, and leaves the turn's messages unchanged otherwise", () => {
    const withLayout: PortfolioDoc = { ...doc, blocks: doc.blocks.map((b) => (b.type === "projects" ? { ...b, design: { background: "plain", align: "left", spacing: "regular", buttonStyle: "solid", buttonShape: "rounded", cardSize: "medium", cta: null, variant: "projects.featured" } } : b)) };
    expect(docForModel(withLayout)).toContain('"layout":"projects.featured"');
    expect(docForModel(doc)).not.toContain('"layout":"projects');
    const messages = turnMessages({ doc, messages: [{ role: "user", text: "Hi" }], attachments: [], published: false });
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toContain("User message: Hi");
  });
});

describe("the set_layout operation is part of the contract", () => {
  it("is a known operation with a layout field", () => {
    expect(aiOp.safeParse({ op: "set_layout", facetId: "projects-1", layout: "projects.featured" }).success).toBe(true);
    expect(aiOp.safeParse({ op: "set_layout", facetId: "projects-1", layout: "x".repeat(61) }).success).toBe(false);
  });
});
