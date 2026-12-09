// Latest public repositories for the homepage "On GitHub" card. Cached in memory for 30 minutes so the
// unauthenticated GitHub API limit (60 requests/hour) is never an issue; set GITHUB_TOKEN to raise it.
export interface Repo { name: string; description: string; url: string; language: string; stars: number; pushed: string }
const cache = new Map<string, { at: number; repos: Repo[] }>();

export async function latestRepos(username: string, count = 4): Promise<Repo[]> {
  const user = (username || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9-]{1,39}$/.test(user)) return [];
  const hit = cache.get(user);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.repos.slice(0, count);
  try {
    const token = import.meta.env.GITHUB_TOKEN as string | undefined;
    const res = await fetch(`https://api.github.com/users/${user}/repos?sort=pushed&per_page=20&type=owner`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'lordbismark.me', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return hit?.repos.slice(0, count) ?? [];
    const data = (await res.json()) as any[];
    const repos: Repo[] = data.filter((r) => !r.fork && !r.archived && !r.private).map((r) => ({
      name: r.name, description: r.description || '', url: r.html_url, language: r.language || '', stars: r.stargazers_count || 0, pushed: r.pushed_at,
    }));
    cache.set(user, { at: Date.now(), repos });
    return repos.slice(0, count);
  } catch {
    return hit?.repos.slice(0, count) ?? [];
  }
}
