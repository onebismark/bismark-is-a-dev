import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { listPages, getContent } from '../../lib/content';
import { json } from '../../lib/api';

export const prerender = false;

/**
 * "Publish now" from the dashboard: refreshes every cached page immediately
 * instead of waiting for the 60-second cache to expire.
 * Needs ISR_BYPASS_TOKEN (any random string of 32+ characters) set in Vercel.
 */
export const POST: APIRoute = async ({ request, site }) => {
  const token = import.meta.env.ISR_BYPASS_TOKEN as string | undefined;
  if (!token) return json({ ok: false, error: 'not-configured' }, 200);

  // Only signed-in admins may trigger this.
  const auth = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const db = serviceClient();
  if (!auth || !db) return json({ error: 'Unauthorized' }, 401);
  const { data: userData } = await db.auth.getUser(auth);
  const uid = userData.user?.id;
  if (!uid) return json({ error: 'Unauthorized' }, 401);
  const { data: admin } = await db.from('admins').select('user_id').eq('user_id', uid).maybeSingle();
  if (!admin) return json({ error: 'Forbidden' }, 403);

  const origin = new URL(request.url).origin || site?.origin || 'https://lordbismark.me';
  const [pages, { tools }] = await Promise.all([listPages(), getContent()]);
  const { data: posts } = await db.from('posts').select('slug').eq('status', 'published');
  const paths = [
    '/', '/blog', '/projects', '/tools', '/sitemap-index.xml',
    ...tools.items.map((t) => t.href).filter((h) => h.startsWith('/')),
    ...pages.map((p) => `/${p.slug}`),
    ...(posts ?? []).map((p: { slug: string }) => `/blog/${p.slug}`),
  ];
  const unique = [...new Set(paths)];
  const results = await Promise.allSettled(
    unique.map((p) => fetch(origin + p, { headers: { 'x-prerender-revalidate': token }, redirect: 'manual' })),
  );
  const refreshed = results.filter((r) => r.status === 'fulfilled').length;
  return json({ ok: true, refreshed, total: unique.length });
};
