/* eslint-disable @typescript-eslint/no-explicit-any */

export interface RepoCard { name: string; description: string; language: string; stars: number; url: string }

/** Public, non-fork repositories of a GitHub user, most-starred first (unauthenticated GitHub REST API, 60 requests per hour per IP). */
export async function fetchGithubRepos(username: string, limit = 6): Promise<RepoCard[]> {
  const user = username.trim().replace(/^@/, "");
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(user)) throw new Error("Enter a valid GitHub username first.");
  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=updated&per_page=30&type=owner`, { headers: { accept: "application/vnd.github+json" } });
  if (res.status === 404) throw new Error(`GitHub has no user called "${user}".`);
  if (res.status === 403 || res.status === 429) throw new Error("GitHub's rate limit for unauthenticated requests was reached. Try again later or add repositories by hand.");
  if (!res.ok) throw new Error(`GitHub answered ${res.status}. Try again later.`);
  const repos = (await res.json()) as any[];
  const items = repos.filter((r) => !r.fork && !r.private).sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, limit).map((r) => ({
    name: String(r.name).slice(0, 100), description: String(r.description ?? "").slice(0, 400), language: String(r.language ?? "").slice(0, 40), stars: Number(r.stargazers_count) || 0, url: String(r.html_url),
  }));
  if (!items.length) throw new Error("No public, non-fork repositories found for this user.");
  return items;
}
