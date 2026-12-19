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
  if (!token) { await indexnow; return json({ ok: false, error: 'not-configured' }, 200); }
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
  const ping = await indexnow;
  return json({ ok: true, refreshed, total: unique.length, indexed: ping.sent });
};
