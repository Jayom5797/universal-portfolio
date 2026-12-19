import { parseDoc } from "@/lib/doc";
import type { PortfolioDoc } from "@/lib/schema";

const KEY = "universal-portfolio.guest-draft.v1";

/** Guest drafts live only in this browser's localStorage until the visitor signs up and imports them. */
export function loadGuestDraft(): PortfolioDoc | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = parseDoc(JSON.parse(raw));
    return parsed.ok ? parsed.doc : null;
  } catch {
    return null;
  }
}

export function saveGuestDraft(doc: PortfolioDoc) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(doc));
  } catch {
    throw new Error("This browser blocked local storage, so the draft cannot be kept.");
  }
}

export function clearGuestDraft() {
  window.localStorage.removeItem(KEY);
}
