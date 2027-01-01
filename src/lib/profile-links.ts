/**
 * Small, pure helpers for the links in a profile: GitHub and LinkedIn addresses typed or pasted by the person.
 * Used by the "Your details" card, by the GitHub import and by the tests. Nothing here invents an address: every
 * link comes from a username or a URL the person gave.
 */
export interface ProfileLink { label: string; url: string }

/** Most links a profile holds (the same limit as the schema). */
export const MAX_PROFILE_LINKS = 12;

const GITHUB_USER = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;

/** Reads a GitHub username from "name", "@name" or a github.com address. Returns null when it cannot be a username. */
export function cleanGithubUser(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  const fromUrl = s.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)/i);
  if (fromUrl) s = fromUrl[1];
  s = s.replace(/^@/, "");
  return GITHUB_USER.test(s) ? s : null;
}

export const githubUrl = (user: string) => `https://github.com/${user}`;

/** Reads a LinkedIn profile address. Accepts "linkedin.com/in/name" with or without https and www. Returns a clean https URL, or null. */
export function cleanLinkedinUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  let u: URL;
  try { u = new URL(withScheme); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "linkedin.com") return null;
  const path = u.pathname.replace(/\/+$/, "");
  if (!/^\/(in|pub|company|school)\/[^/]+/i.test(path)) return null;
  return `https://www.linkedin.com${path}`;
}

/** The host of an address without "www.", or "" when it is not an address. */
export function hostOf(url: string): string {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
}

/**
 * Puts a link on the list. A link to the same site is replaced (so typing a new LinkedIn address updates the old one
 * instead of adding a second); otherwise it is added. The list never grows past the limit.
 */
export function upsertLink(links: ProfileLink[], label: string, url: string): ProfileLink[] {
  const host = hostOf(url);
  const i = host ? links.findIndex((l) => hostOf(l.url) === host) : -1;
  if (i >= 0) return links.map((l, n) => (n === i ? { label: l.label || label, url } : l));
  return links.length >= MAX_PROFILE_LINKS ? links : [...links, { label, url }];
}

/** After a GitHub import: adds the person's GitHub address unless the profile already links to github.com. */
export function withGithubLink(links: ProfileLink[], username: string): ProfileLink[] {
  const user = cleanGithubUser(username);
  if (!user) return links;
  if (links.some((l) => hostOf(l.url) === "github.com")) return links;
  return links.length >= MAX_PROFILE_LINKS ? links : [...links, { label: "GitHub", url: githubUrl(user) }];
}

/** What the "Your details" card collects. Every field is optional, but at least one must be filled. */
export interface DetailsInput { email: string; github: string; linkedin: string }
export type DetailsResult = { ok: true; email: string; github: string | null; linkedin: string | null } | { ok: false; error: string };

/** Checks the card's fields and returns clean values, or one sentence saying what to fix. */
export function readDetails(input: DetailsInput): DetailsResult {
  const email = input.email.trim();
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { ok: false, error: "That email address doesn't look right." };
  const githubRaw = input.github.trim();
  const github = githubRaw ? cleanGithubUser(githubRaw) : null;
  if (githubRaw && !github) return { ok: false, error: "That doesn't look like a GitHub username. Use the name from github.com/your-name." };
  const linkedinRaw = input.linkedin.trim();
  const linkedin = linkedinRaw ? cleanLinkedinUrl(linkedinRaw) : null;
  if (linkedinRaw && !linkedin) return { ok: false, error: "Paste your LinkedIn profile address, for example linkedin.com/in/your-name." };
  if (!email && !github && !linkedin) return { ok: false, error: "Fill in at least one of the three." };
  return { ok: true, email, github, linkedin };
}

/** The profile links after saving the card: LinkedIn and GitHub addresses added, or replaced when the profile already links to that site. */
export function detailsLinks(links: ProfileLink[], d: { github: string | null; linkedin: string | null }): ProfileLink[] {
  let next = links;
  if (d.linkedin) next = upsertLink(next, "LinkedIn", d.linkedin);
  if (d.github) next = upsertLink(next, "GitHub", githubUrl(d.github));
  return next;
}
