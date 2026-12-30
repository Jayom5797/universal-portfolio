import type { AiOp, InvalidOp } from "@/lib/ai/protocol";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Anti-fabrication guard for operations written by the model. For facet types that state facts about a
 * person, every identifying field (role, organisation, degree, institution, title, issuer, venue, DOI, author)
 * must appear in the grounding text: what the user wrote, their résumé, and the portfolio as it is. Numbers
 * anywhere in the model's text must appear there too. Operations that fail are dropped with a reason.
 */
/** Identity fields must appear verbatim; they name who, where and what credential. */
const FACT_FIELDS: Record<string, string[]> = {
  experience: ["role", "org"],
  education: ["degree", "institution"],
  achievements: ["issuer"],
  publications: ["venue", "doi", "authors"],
  testimonials: ["quote", "author"],
};
/** Descriptive titles may be reworded, but most of their content words must come from what the user shared. */
const TITLE_FIELDS: Record<string, string[]> = { achievements: ["title"], projects: ["title"], publications: ["title"] };

export const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%+.#/-]+/g, " ").replace(/\s+/g, " ").trim();

/** Numbers that carry a claim: 2+ digits, decimals, percentages, multipliers. Years and dates must be grounded too. */
function numbersIn(s: string): string[] {
  return (s.match(/\d+(?:[.,]\d+)?\s*(?:%|x\b|k\b|m\b|cr\b|lakh\b)?/gi) ?? []).map((n) => n.replace(/\s+/g, "").toLowerCase()).filter((n) => n.replace(/\D/g, "").length >= 2 || /[%x]$/.test(n));
}

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => { if (k !== "key" && k !== "url" && k !== "repoUrl" && k !== "mime") strings(x, out); });
  return out;
}

export function groundOps(ops: AiOp[], groundingText: string, facetTypeById: Map<string, string>): { kept: AiOp[]; dropped: InvalidOp[] } {
  const ground = norm(groundingText);
  const groundNums = new Set(numbersIn(groundingText));
  const grounded = (value: string) => {
    const v = norm(value);
    return !v || ground.includes(v);
  };
  // Reworded text passes when at least 70 % of its content words (4+ letters) occur in the grounding text.
  const groundWords = new Set(ground.split(" "));
  const mostlyGrounded = (value: string, threshold = 0.7) => {
    const ws = norm(value).split(" ").filter((w) => w.length >= 4);
    if (!ws.length) return true;
    return ws.filter((w) => groundWords.has(w) || [...groundWords].some((g) => g.length >= 5 && (g.startsWith(w.slice(0, 5)) || w.startsWith(g.slice(0, 5))))).length / ws.length >= threshold;
  };
  const kept: AiOp[] = [];
  const dropped: InvalidOp[] = [];
  for (const op of ops) {
    const problems: string[] = [];
    // Numbers in any text the model wrote (summaries, bios, descriptions) must come from the user.
    const texts = [...strings(op.data), ...strings(op.profile), op.title ?? ""];
    for (const t of texts) for (const n of numbersIn(t)) if (!groundNums.has(n)) problems.push(`the number "${n}"`);
    const type = op.op === "add_facet" ? op.facetType : op.op === "update_facet" && op.facetId ? facetTypeById.get(op.facetId) : undefined;
    const fields = type ? FACT_FIELDS[type] : undefined;
    const items = Array.isArray((op.data as any)?.items) ? ((op.data as any).items as any[]) : [];
    if (fields) {
      for (const item of items) {
        for (const f of fields) {
          const v = typeof item?.[f] === "string" ? item[f] : "";
          if (v && !grounded(v)) problems.push(`"${v.slice(0, 60)}"`);
        }
      }
    }
    const titles = type ? TITLE_FIELDS[type] : undefined;
    if (titles) {
      for (const item of items) {
        for (const f of titles) {
          const v = typeof item?.[f] === "string" ? item[f] : "";
          if (v && !grounded(v) && !mostlyGrounded(v)) problems.push(`"${v.slice(0, 60)}"`);
        }
      }
    }
    // Long prose the model wrote: at least 75 % of its content words must come from what the user shared.
    const prose = [
      ...(op.profile && typeof (op.profile as any).bio === "string" ? [(op.profile as any).bio as string] : []),
      ...(type === "about" || type === "text" ? [String((op.data as any)?.body ?? "")] : []),
      ...items.flatMap((it: any) => ["summary", "description", "outcome"].map((k) => (typeof it?.[k] === "string" ? it[k] : ""))),
    ].filter((s) => s.trim().split(/\s+/).length >= 8);
    for (const text of prose) if (!grounded(text) && !mostlyGrounded(text, 0.75)) problems.push(`new wording "${text.slice(0, 50)}…"`);
    if (problems.length) {
      const unique = [...new Set(problems)].slice(0, 3).join(", ");
      dropped.push({ op: op.op, message: `Not applied: ${unique} ${problems.length === 1 ? "does" : "do"} not appear in anything you shared, so Prism AI did not add ${problems.length === 1 ? "it" : "them"}. Tell Prism AI if it is correct.` });
    } else kept.push(op);
  }
  return { kept, dropped };
}
