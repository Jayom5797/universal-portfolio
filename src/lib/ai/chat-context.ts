import { detectLayoutRequest } from "@/lib/ai/layout-intent";
import type { ChatMessage } from "@/lib/ai/protocol";
import type { PortfolioDoc } from "@/lib/schema";

/**
 * Decides how much of the fixed instructions a chat turn needs. The decision uses only what the app already knows: the
 * person's message, the open portfolio, the facet selected in the editor and the files attached. No model is asked, and
 * nothing here reads the text of an attached file. When a request is not clearly one of the narrow kinds below, the plan
 * is "broad": the same instructions and catalogs as before, so a request is never served less than it needs.
 */
export type ChatIntent =
  | "general" // a greeting, thanks or a question about the product: no catalog is needed
  | "edit-content" // wording or entries of named sections: only those sections' fields are needed
  | "design" // the look or the layout of named sections, or the theme: only the layout menus and the theme list are needed
  | "build" // a new portfolio, or one with no content yet: everything is needed
  | "broad"; // anything else: everything is needed

export interface ChatContextPlan {
  intent: ChatIntent;
  /** Facet types whose field lists are included, or "all". */
  facetTypes: string[] | "all";
  templates: boolean;
  themes: boolean;
  /** Section types whose layout menus are included. */
  layoutTypes: string[];
  /** Ids of the facets shown in full in the document. Undefined shows them all in full. */
  focus?: string[];
  /** A short plain reason, for logs and tests. Never contains the message. */
  reason: string;
}

export interface ChatContextInput {
  text: string;
  doc: PortfolioDoc;
  selectedFacetId?: string | null;
  hasAttachments: boolean;
  hasResume: boolean;
  /** Set to false to get the full instructions for every turn. */
  enabled?: boolean;
  history?: ChatMessage[];
}

const NOUNS: Record<string, string[]> = {
  hero: ["hero", "headline", "intro", "introduction", "top section"],
  about: ["about", "bio", "summary"],
  text: ["text section", "free text"],
  skills: ["skills", "skill"],
  projects: ["projects", "project"],
  caseStudy: ["case study", "case studies"],
  experience: ["experience", "work history", "jobs", "employment", "roles"],
  education: ["education", "degrees", "studies"],
  achievements: ["achievements", "certifications", "certificates", "awards", "credentials"],
  repos: ["repos", "repositories", "github"],
  equipment: ["equipment", "machines"],
  model3d: ["3d model", "3d models", "model", "models", "cad"],
  gallery: ["gallery", "photos", "pictures", "images"],
  document: ["document", "documents", "pdf"],
  chart: ["chart", "charts", "graph", "kpis"],
  publications: ["publications", "papers", "articles"],
  resources: ["resources", "handouts", "materials"],
  testimonials: ["testimonials", "quotes", "reviews", "recommendations"],
  links: ["links"],
  contact: ["contact", "get in touch"],
};
const STRONG_CONTENT = /\b(add|write|rewrite|reword|rephrase|shorten|lengthen|expand|remove|delete|fix|correct|translate|improve|polish|tighten|summari[sz]e|attach|upload|import|move|reorder|hide|rename|retitle|fill|replace)\b/;
const WEAK_CONTENT = /\b(change|update|edit|show|make|set|turn)\b/;
const LAYOUT_WORDS = /\b(layout|layouts|arrange|arrangement|lay out)\b/;
const THEME_WORDS = /\b(theme|accent|colou?rs?|dark mode|light mode|font|typography)\b/;
const LOOK_WORDS = /\b(look|looks|appearance|styling|spacing|background)\b/;
const BUILD = /\b(build|create|generate|draft)\b.*\b(portfolio|prism|site|website|draft|page|profile)\b|\bfrom (my )?(resume|cv|r[eé]sum[eé])\b|\bstart (my|a|the) (portfolio|prism)\b/;
const TEMPLATE = /\btemplates?\b/;
const NEW_SECTION = /\b(new|another|extra|more) (section|facet|sections|facets)\b|\badd (a|an|the) [a-z0-9 ]{0,30}(section|facet)\b/;
const GENERAL = /^(hi|hello|hey|thanks|thank you|thx|bye|good (morning|evening|night))\b[ !.,]*$|\b(what can you|what do you|who are you|how do you work|how does (this|prism|it) work|how (do|can) i (use|publish|share|log in|sign in|delete my account)|can you help|help me understand|explain how)\b/;

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s'-]+/g, " ").replace(/\s+/g, " ").trim();
const hasWord = (text: string, phrase: string) => new RegExp(`(^| )${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`).test(text);
const hasContent = (b: PortfolioDoc["blocks"][number]) => Object.values(b.data as Record<string, unknown>).some((v) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.length > 20 : !!v && typeof v === "object"));

/** The sections of the open portfolio that a message names, plus the one selected in the editor. */
function targetsOf(text: string, input: ChatContextInput): { types: string[]; ids: string[] } {
  const types = new Set<string>();
  for (const [type, nouns] of Object.entries(NOUNS)) if (nouns.some((n) => hasWord(text, n))) types.add(type);
  const selected = input.doc.blocks.find((b) => b.id === input.selectedFacetId);
  if (selected) types.add(selected.type);
  const blocks = input.doc.blocks.filter((b) => types.has(b.type));
  return { types: [...new Set(blocks.map((b) => b.type))], ids: blocks.map((b) => b.id) };
}

const BROAD = (reason: string): ChatContextPlan => ({ intent: "broad", facetTypes: "all", templates: true, themes: true, layoutTypes: [], reason });

export function planChatContext(input: ChatContextInput): ChatContextPlan {
  if (input.enabled === false) return BROAD("context filtering is off");
  const text = normalize(input.text);
  if (!text) return BROAD("no message text");
  // Files change what a reply may need (which facet can hold them), and a résumé means a portfolio is being built.
  if (input.hasResume) return { ...BROAD("a résumé is attached"), intent: "build" };
  if (input.hasAttachments) return BROAD("files are attached");
  const content = input.doc.blocks.filter((b) => b.type !== "hero" && b.type !== "contact" && hasContent(b)).length;
  const profileEmpty = !input.doc.profile.name && !input.doc.profile.headline && !input.doc.profile.bio;
  if (BUILD.test(text) || content === 0 || profileEmpty) return { ...BROAD("a portfolio is being built"), intent: "build" };
  const strong = STRONG_CONTENT.test(text);
  const { types, ids } = targetsOf(text, input);
  // A layout named in the words of a section that exists is a design request, whatever else the message says.
  const namedLayout = types.some((t) => detectLayoutRequest(t, text));
  const design = LAYOUT_WORDS.test(text) || THEME_WORDS.test(text) || LOOK_WORDS.test(text) || namedLayout;
  if (GENERAL.test(text) && !strong && !design) {
    return { intent: "general", facetTypes: [], templates: false, themes: false, layoutTypes: [], focus: [], reason: "a greeting or a question about the product" };
  }
  if (design && strong) return BROAD("both content and design are asked for");
  if (design) {
    const layoutAsked = LAYOUT_WORDS.test(text) || namedLayout;
    const themeAsked = THEME_WORDS.test(text) || (LOOK_WORDS.test(text) && !types.length);
    if (layoutAsked && !types.length) return BROAD("a layout was asked for but no section was named");
    if (!layoutAsked && !themeAsked && !types.length) return BROAD("a look was asked for with nothing to attach it to");
    if (types.length > 4) return BROAD("too many sections named for a narrow plan");
    return {
      intent: "design", facetTypes: [], templates: TEMPLATE.test(text), themes: themeAsked || TEMPLATE.test(text),
      layoutTypes: layoutAsked || LOOK_WORDS.test(text) ? types : [], focus: layoutAsked || types.length ? ids : [],
      reason: layoutAsked ? "a layout of named sections" : "the look of the page",
    };
  }
  if (NEW_SECTION.test(text)) return BROAD("a new kind of section may be wanted");
  if ((strong || WEAK_CONTENT.test(text)) && types.length && types.length <= 4 && !TEMPLATE.test(text)) {
    // The facets already on the page are always described, so a new entry can go into the right one even when the message names another.
    const present = [...new Set(input.doc.blocks.map((b) => b.type))];
    return { intent: "edit-content", facetTypes: [...new Set([...types, ...present])], templates: false, themes: false, layoutTypes: [], focus: ids, reason: "wording or entries of named sections" };
  }
  return BROAD("the request is not clearly narrow");
}
