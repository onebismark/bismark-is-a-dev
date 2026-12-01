import type { APIRoute } from 'astro';
import { getPublishedPosts } from '../lib/supabase';
import { getContent } from '../lib/content';

export const prerender = false;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

export const GET: APIRoute = async ({ site }) => {
  const base = (site?.href ?? 'https://lordbismark.me/').replace(/\/$/, '');
  const [posts, { site: s, blog }] = await Promise.all([getPublishedPosts(), getContent()]);
  const items = posts.map((p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${base}/blog/${p.slug}</link>
      <guid isPermaLink="true">${base}/blog/${p.slug}</guid>
      <pubDate>${new Date(p.published_at ?? p.created_at).toUTCString()}</pubDate>
      ${p.excerpt ? `<description>${esc(p.excerpt)}</description>` : ''}
      ${p.category ? `<category>${esc(p.category)}</category>` : ''}
      <author>noreply@lordbismark.me (${esc(p.author_name)})</author>
    </item>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(s.defaultTitle)} — Blog</title>
    <link>${base}/blog</link>
    <description>${esc(blog.metaDescription)}</description>
    <language>en</language>
    <atom:link href="${base}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
