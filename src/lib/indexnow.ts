// IndexNow: tells Bing, Yandex, Seznam, Naver (and others sharing the protocol) the moment a page changes.
import { createHash } from 'node:crypto';

/** INDEXNOW_KEY if set, otherwise a stable key derived from a server secret (no setup needed). */
export function indexNowKey(): string | null {
  const explicit = (import.meta.env.INDEXNOW_KEY as string | undefined)?.trim();
  if (explicit && /^[A-Za-z0-9-]{8,128}$/.test(explicit)) return explicit;
  const secret = (import.meta.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined) || (import.meta.env.CRON_SECRET as string | undefined);
  if (!secret) return null;
  return createHash('sha256').update(`indexnow:${secret}`).digest('hex').slice(0, 32);
}

/** Send changed URLs (absolute, on the live domain only). Never throws. */
export async function pingIndexNow(siteOrigin: string, paths: string[]): Promise<{ ok: boolean; sent: number; status?: number }> {
  const key = indexNowKey();
  const host = new URL(siteOrigin).host;
  if (!key || !paths.length || /localhost|127\.0\.0\.1|vercel\.app$/.test(host)) return { ok: false, sent: 0 };
  const urlList = [...new Set(paths.filter((p) => p.startsWith('/')).map((p) => `${siteOrigin}${p}`))].slice(0, 500);
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation: `${siteOrigin}/indexnow-key.txt`, urlList }),
      signal: AbortSignal.timeout(5000),
    });
    return { ok: res.ok, sent: urlList.length, status: res.status };
  } catch {
    return { ok: false, sent: 0 };
  }
}
