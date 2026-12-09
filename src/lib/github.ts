// Latest public repositories for the homepage "On GitHub" card. Cached in memory for 30 minutes so the
// unauthenticated GitHub API limit (60 requests/hour) is never an issue; set GITHUB_TOKEN to raise it.
export interface Repo { name: string; description: string; url: string; language: string; stars: number; pushed: string }
const cache = new Map<string, { at: number; repos: Repo[] }>();

/** Leave out repositories whose name or description mentions any of these words. */
const without = (repos: Repo[], hide: string[]) => {
  const words = hide.map((w) => w.trim().toLowerCase()).filter(Boolean);
  return words.length ? repos.filter((r) => !words.some((w) => `${r.name} ${r.description}`.toLowerCase().includes(w))) : repos;
};

export async function latestRepos(username: string, count = 4, hide: string[] = []): Promise<Repo[]> {
  const user = (username || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9-]{1,39}$/.test(user)) return [];
  const hit = cache.get(user);
  if (hit && Date.now() - hit.at < 30 * 60_000) return without(hit.repos, hide).slice(0, count);
  try {
    const token = import.meta.env.GITHUB_TOKEN as string | undefined;
    const res = await fetch(`https://api.github.com/users/${user}/repos?sort=pushed&per_page=30&type=owner`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'lordbismark.me', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return hit ? without(hit.repos, hide).slice(0, count) : [];
    const data = (await res.json()) as any[];
    const repos: Repo[] = data.filter((r) => !r.fork && !r.archived && !r.private).map((r) => ({
      name: r.name, description: r.description || '', url: r.html_url, language: r.language || '', stars: r.stargazers_count || 0, pushed: r.pushed_at,
    }));
    cache.set(user, { at: Date.now(), repos });
    return without(repos, hide).slice(0, count);
  } catch {
    return hit ? without(hit.repos, hide).slice(0, count) : [];
  }
}
