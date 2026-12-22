import type { APIRoute } from 'astro';
import { serviceClient, getProjects, hasStory, projectSlug } from '../../lib/supabase';
import { listPages } from '../../lib/content';
import { json } from '../../lib/api';
import { isAdminToken, bearer } from '../../lib/admin-auth';
import { pingIndexNow } from '../../lib/indexnow';

export const prerender = false;

/**
 * "Publish now" from the dashboard: refreshes every cached page immediately
 * instead of waiting for the 60-second cache to expire.
 * Needs ISR_BYPASS_TOKEN (any random string of 32+ characters) set in Vercel.
 */
export const POST: APIRoute = async ({ request, site }) => {
  // Only signed-in admins (with 2FA when enabled) may trigger this.
  if (!(await isAdminToken(bearer(request)))) return json({ error: 'Unauthorized' }, 401);
  const origin = new URL(request.url).origin || site?.origin || 'https://lordbismark.me';

  // Tell search engines (IndexNow) which pages just changed.
  const body = (await request.json().catch(() => ({}))) as { paths?: unknown };
  const changed = Array.isArray(body.paths) ? body.paths.filter((p): p is string => typeof p === 'string' && /^\/[\w\-/.]*$/.test(p)).slice(0, 100) : [];
  const indexnow = changed.length ? pingIndexNow(origin, changed) : Promise.resolve({ ok: false, sent: 0 });

  const token = import.meta.env.ISR_BYPASS_TOKEN as string | undefined;
  if (!token) {
    // Pages refresh within a minute on their own; still get the changed pages' share images ready.
    await Promise.all([indexnow, warmShareImages(origin, changed.length ? changed : ['/'])]);
    return json({ ok: false, error: 'not-configured' }, 200);
  }
  const db = serviceClient();
  if (!db) return json({ error: 'Not configured' }, 503);

  const pages = await listPages();
  const { data: posts } = await db.from('posts').select('slug').eq('status', 'published');
  const { data: albums } = await db.from('albums').select('slug');
  const projects = await getProjects();
  const paths = [
    '/', '/blog', '/projects', '/search', '/links', '/til', '/cv', '/cv/academic', '/cv/work', '/sitemap.xml', '/rss.xml', '/search.json',
    ...pages.map((p) => `/${p.slug}`),
    ...(posts ?? []).map((p: { slug: string }) => `/blog/${p.slug}`),
    '/photography',
    ...(albums ?? []).map((a: { slug: string }) => `/photography/${a.slug}`),
    ...(projects ?? []).filter(hasStory).map((p) => `/projects/${projectSlug(p)}`),
  ];
  const unique = [...new Set(paths)];
  const results = await Promise.allSettled(
    unique.map((p) => fetch(origin + p, { headers: { 'x-prerender-revalidate': token }, redirect: 'manual' })),
  );
  const refreshed = results.filter((r) => r.status === 'fulfilled').length;
  // Share images for the fresh pages, made now so they're cached before anyone shares a link.
  const fresh = await Promise.all(results.map((r) => (r.status === 'fulfilled' && r.value.ok ? r.value.text().catch(() => '') : Promise.resolve(''))));
  const [ping, warmed] = await Promise.all([indexnow, warmImages(origin, fresh.map(shareImageIn))]);
  return json({ ok: true, refreshed, total: unique.length, indexed: ping.sent, images: warmed });
};

/** The share image a page's HTML points to (only this site's own made-for-you or converted images). */
function shareImageIn(html: string): string {
  const m = html.match(/<meta property="og:image" content="([^"]+)"/);
  return m ? m[1].replace(/&amp;/g, '&') : '';
}

/**
 * Makes share images ahead of time. The first one after the server has been idle takes a few
 * seconds, and WhatsApp, X and LinkedIn give up quickly; once made, the CDN keeps it for a week.
 */
async function warmImages(origin: string, urls: string[]): Promise<number> {
  const own = [...new Set(urls.filter(Boolean))]
    .map((u) => { try { const x = new URL(u, origin); return /^\/api\/(og|share-image)$/.test(x.pathname) ? origin + x.pathname + x.search : ''; } catch { return ''; } })
    .filter(Boolean)
    .slice(0, 60);
  let done = 0;
  const queue = [...own];
  const worker = async () => { for (let u = queue.shift(); u; u = queue.shift()) if ((await fetch(u, { signal: AbortSignal.timeout(15000) }).catch(() => null))?.ok) done++; };
  // Stop waiting after 6 s (a save shouldn't hang): anything left is made the first time it's asked for.
  await Promise.race([Promise.all([...Array(4)].map(worker)), new Promise((r) => setTimeout(r, 6000))]);
  return done;
}

/** Without the refresh token: read the changed pages as they are and warm their share images. */
async function warmShareImages(origin: string, paths: string[]): Promise<number> {
  const html = await Promise.all(paths.slice(0, 30).map((p) => fetch(origin + p, { signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.text() : '')).catch(() => '')));
  return warmImages(origin, html.map(shareImageIn));
}
