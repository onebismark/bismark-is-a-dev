import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { listPages, getContent } from '../../lib/content';
import { json } from '../../lib/api';
import { isAdminToken, bearer } from '../../lib/admin-auth';

export const prerender = false;

/**
 * "Publish now" from the dashboard: refreshes every cached page immediately
 * instead of waiting for the 60-second cache to expire.
 * Needs ISR_BYPASS_TOKEN (any random string of 32+ characters) set in Vercel.
 */
export const POST: APIRoute = async ({ request, site }) => {
  const token = import.meta.env.ISR_BYPASS_TOKEN as string | undefined;
  if (!token) return json({ ok: false, error: 'not-configured' }, 200);

  // Only signed-in admins (with 2FA when enabled) may trigger this.
  if (!(await isAdminToken(bearer(request)))) return json({ error: 'Unauthorized' }, 401);
  const db = serviceClient();
  if (!db) return json({ error: 'Not configured' }, 503);

  const origin = new URL(request.url).origin || site?.origin || 'https://lordbismark.me';
  const [pages, { tools }] = await Promise.all([listPages(), getContent()]);
  const { data: posts } = await db.from('posts').select('slug').eq('status', 'published');
  const { data: albums } = await db.from('albums').select('slug');
  const paths = [
    '/', '/blog', '/projects', '/tools', '/search', '/sitemap-index.xml', '/rss.xml', '/search.json',
    ...tools.items.map((t) => t.href).filter((h) => h.startsWith('/')),
    ...pages.map((p) => `/${p.slug}`),
    ...(posts ?? []).map((p: { slug: string }) => `/blog/${p.slug}`),
    '/photography',
    ...(albums ?? []).map((a: { slug: string }) => `/photography/${a.slug}`),
  ];
  const unique = [...new Set(paths)];
  const results = await Promise.allSettled(
    unique.map((p) => fetch(origin + p, { headers: { 'x-prerender-revalidate': token }, redirect: 'manual' })),
  );
  const refreshed = results.filter((r) => r.status === 'fulfilled').length;
  return json({ ok: true, refreshed, total: unique.length });
};
