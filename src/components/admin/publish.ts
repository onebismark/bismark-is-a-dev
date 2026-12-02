import { db } from './db';

/**
 * Ask the site to refresh its cached pages right away.
 * Returns a human message: instant when ISR_BYPASS_TOKEN is set, otherwise "within a minute".
 * changedPaths (e.g. ['/blog/my-post']) are also sent to search engines through IndexNow.
 */
export async function publish(changedPaths: string[] = []): Promise<string> {
  try {
    const { data } = await db()!.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch('/api/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ paths: changedPaths }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.ok) return `Saved and published: ${body.refreshed} pages refreshed. Changes are live now.`;
  } catch { /* fall through */ }
  return 'Saved. Changes will be live on the site within about a minute.';
}
