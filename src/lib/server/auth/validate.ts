import "server-only";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Trims and lowercases an email address. Returns null when it is not a plausible address. */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length < 5 || email.length > 254) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** A sentence for the user when the password is not acceptable, otherwise null. */
export function passwordProblem(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0) return "Enter a password.";
  if (raw.length < PASSWORD_MIN) return `Use a password of at least ${PASSWORD_MIN} characters.`;
  if (raw.length > PASSWORD_MAX) return "That password is too long.";
  return null;
}

/** The name shown in the app: what the user typed, or the part of their email before the @. */
export function displayName(raw: unknown, email: string): string {
  const typed = typeof raw === "string" ? raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "";
  return typed || email.split("@")[0];
}
