import type { Block, PortfolioDoc } from "@/lib/schema";

export interface Gap { id: string; text: string; prompt: string }
export interface Completeness { score: number; gaps: Gap[] }

/* eslint-disable @typescript-eslint/no-explicit-any */
export const hasItems = (b: Block) => {
  const d = b.data as any;
  if (Array.isArray(d.items)) return d.items.length > 0;
  if (Array.isArray(d.groups)) return d.groups.some((g: any) => g.items?.length);
  if (b.type === "model3d") return !!d.model?.key;
  if (b.type === "document") return !!d.file?.key;
  if (b.type === "chart") return (d.points?.length ?? 0) > 0 || (d.kpis?.length ?? 0) > 0;
  if (b.type === "caseStudy") return !!(d.heading || d.context);
  if (b.type === "about" || b.type === "text") return !!String(d.body ?? "").trim();
  return true;
};

const WORK = new Set(["projects", "caseStudy", "repos", "model3d", "gallery", "document", "publications", "resources", "chart"]);

/** Rule-based checks of what a visitor would miss. Each gap carries a prompt the user can send to Prism AI. */
export function assessCompleteness(doc: PortfolioDoc): Completeness {
  const visible = doc.blocks.filter((b) => b.visible);
  const checks: [boolean, Gap][] = [
    [!!doc.profile.name.trim(), { id: "name", text: "Add your name", prompt: "Let's add my name and headline." }],
    [!!doc.profile.headline.trim(), { id: "headline", text: "Add a one-line headline", prompt: "Help me write a one-line professional headline." }],
    [doc.profile.bio.trim().length >= 60, { id: "bio", text: "Write a short professional summary", prompt: "Write a professional summary from what you know about me." }],
    [!!doc.profile.avatar?.key, { id: "photo", text: "Add a profile photo", prompt: "I want to add a profile photo." }],
    [visible.some((b) => WORK.has(b.type) && hasItems(b)), { id: "work", text: "Show at least one piece of work", prompt: "What work samples should I add for my profession?" }],
    [visible.some((b) => (b.type === "experience" || b.type === "education") && hasItems(b)), { id: "history", text: "Add experience or education", prompt: "Let's add my experience and education." }],
    [visible.some((b) => b.type === "skills" && hasItems(b)), { id: "skills", text: "List your skills", prompt: "Let's add my skills." }],
    [doc.profile.links.some((l) => l.url) || !!doc.profile.email, { id: "contact", text: "Give visitors a way to reach you", prompt: "How should people contact me?" }],
    [!visible.some((b) => b.type !== "hero" && b.type !== "contact" && !hasItems(b)), { id: "empty", text: "Fill or hide empty facets", prompt: "Which facets are still empty? Fill or hide them." }],
    [!doc.isDemo, { id: "demo", text: "Replace the sample content", prompt: "Which parts are still sample content?" }],
  ];
  const passed = checks.filter(([ok]) => ok).length;
  return { score: Math.round((passed / checks.length) * 100), gaps: checks.filter(([ok]) => !ok).map(([, g]) => g) };
}
