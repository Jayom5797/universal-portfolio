import { RESERVED_SLUGS, slugSchema } from "@/lib/schema";

/** Shared by the browser form and the server so both apply the same rules to a Prism Profile address. */
export function validateSlug(raw: string): { ok: true; slug: string } | { ok: false; error: string } {
  const r = slugSchema.safeParse(raw);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Invalid address" };
  if (RESERVED_SLUGS.has(r.data)) return { ok: false, error: "That address is reserved. Choose another." };
  return { ok: true, slug: r.data };
}
