import { db } from './db';

/**
 * Ask the site to refresh its cached pages right away.
 * Returns a human message: instant when ISR_BYPASS_TOKEN is set, otherwise "within a minute".
 */
export async function publish(): Promise<string> {
  try {
    const { data } = await db()!.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch('/api/revalidate', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.ok) return `Saved and published: ${body.refreshed} pages refreshed. Changes are live now.`;
  } catch { /* fall through */ }
  return 'Saved. Changes will be live on the site within about a minute.';
}
