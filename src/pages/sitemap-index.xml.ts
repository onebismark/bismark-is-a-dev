import type { APIRoute } from 'astro';
import { listPages, getContent } from '../lib/content';
import { getPublishedPosts } from '../lib/supabase';

export const prerender = false;

export const GET: APIRoute = async ({ site }) => {
  const base = (site?.href ?? 'https://lordbismark.me/').replace(/\/$/, '');
  const [pages, posts, { tools }] = await Promise.all([listPages(), getPublishedPosts(), getContent()]);
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: `${base}/` },
    { loc: `${base}/projects` },
    { loc: `${base}/blog` },
    { loc: `${base}/tools` },
    ...tools.items.filter((t) => t.href.startsWith('/')).map((t) => ({ loc: base + t.href })),
    ...pages.filter((p) => !p.noindex).map((p) => ({ loc: `${base}/${p.slug}` })),
    ...posts.map((p) => ({ loc: `${base}/blog/${p.slug}`, lastmod: (p.updated_at || p.published_at || '').slice(0, 10) || undefined })),
  ];
  const seen = new Set<string>();
  const body = urls
    .filter((u) => !seen.has(u.loc) && seen.add(u.loc))
    .map((u) => `  <url><loc>${u.loc.replace(/&/g, '&amp;')}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`)
    .join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
