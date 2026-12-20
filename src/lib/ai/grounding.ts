import type { AiOp, InvalidOp } from "@/lib/ai/protocol";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Anti-fabrication guard for operations written by the model. For facet types that state facts about a
 * person, every identifying field (role, organisation, degree, institution, title, issuer, venue, DOI, author)
 * must appear in the grounding text: what the user wrote, their résumé, and the portfolio as it is. Numbers
 * anywhere in the model's text must appear there too. Operations that fail are dropped with a reason.
 */
const FACT_FIELDS: Record<string, string[]> = {
  experience: ["role", "org"],
  education: ["degree", "institution"],
  achievements: ["title", "issuer"],
  publications: ["title", "venue", "doi", "authors"],
  projects: ["title"],
  testimonials: ["quote", "author"],
};

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%+.#/-]+/g, " ").replace(/\s+/g, " ").trim();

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
    if (problems.length) {
      const unique = [...new Set(problems)].slice(0, 3).join(", ");
      dropped.push({ op: op.op, message: `Not applied: ${unique} ${problems.length === 1 ? "does" : "do"} not appear in anything you shared, so Prism AI did not add ${problems.length === 1 ? "it" : "them"}. Tell Prism AI if it is correct.` });
    } else kept.push(op);
  }
  return { kept, dropped };
}
