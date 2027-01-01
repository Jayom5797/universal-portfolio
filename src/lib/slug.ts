import { RESERVED_SLUGS, slugSchema } from "@/lib/schema";

/** Shared by the browser form and the server so both apply the same rules to a Prism Profile address. */
export function validateSlug(raw: string): { ok: true; slug: string } | { ok: false; error: string } {
  const r = slugSchema.safeParse(raw);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Invalid address" };
  if (RESERVED_SLUGS.has(r.data)) return { ok: false, error: "That address is reserved. Choose another." };
  return { ok: true, slug: r.data };
}

/**
 * A first address for a new portfolio, made from a name or an email's first part. It always passes validateSlug, so the
 * person never has to choose one up front; they can change it before they publish.
 */
export function slugBase(text: string): string {
  const s = text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "");
  const base = s.length >= 3 ? s : s ? `${s}-prism` : "my-prism";
  return RESERVED_SLUGS.has(base) ? `${base}-prism` : base;
}

/** The base address first, then the base with a short random ending, for when the base is taken. */
export function slugCandidates(text: string, random: () => string, tries = 6): string[] {
  const base = slugBase(text);
  return [base, ...Array.from({ length: tries - 1 }, () => `${base.slice(0, 35)}-${random()}`)];
}
