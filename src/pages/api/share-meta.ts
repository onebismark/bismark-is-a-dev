import type { APIRoute } from 'astro';
import { json } from '../../lib/api';
import { isAdminToken, bearer } from '../../lib/admin-auth';
import { sharePath } from '../../lib/share';

export const prerender = false;

const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** The public site's address (the dashboard may run on its own subdomain). */
function siteOrigin(request: Request, site?: URL) {
  const here = new URL(request.url);
  return /^ctrl\./i.test(here.hostname) ? (site?.origin ?? 'https://lordbismark.me') : here.origin;
}

/**
 * For Dashboard → Share previews (admins only):
 *   GET /api/share-meta           → every public address (from the sitemap)
 *   GET /api/share-meta?path=/x   → what apps see when /x is shared right now
 * Only this site's own pages are read.
 */
export const GET: APIRoute = async ({ request, url, site }) => {
  if (!(await isAdminToken(bearer(request)))) return json({ error: 'Unauthorized' }, 401);
  const origin = siteOrigin(request, site);
  const raw = url.searchParams.get('path');

  if (raw === null) {
    const res = await fetch(`${origin}/sitemap.xml`, { signal: AbortSignal.timeout(10000) }).catch(() => null);
    const xml = res?.ok ? await res.text() : '';
    const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => sharePath(decode(m[1])));
    return json({ paths: [...new Set([...paths, '/search'])] }, 200);
  }

  const path = sharePath(raw);
  if (!/^\/[\w\-/.~%]*$/.test(path) || path.includes('..')) return json({ error: 'Bad address' }, 400);
  const res = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!res) return json({ error: 'The page did not answer.' }, 502);
  if (res.status >= 300 && res.status < 400) return json({ path, status: res.status, redirect: res.headers.get('location') || '' }, 200);
  const html = (await res.text()).slice(0, 400_000);
  const head = html.slice(0, html.search(/<\/head>/i) + 1 || html.length);
  const tags: Record<string, string> = {};
  for (const m of head.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"/gi)) if (!(m[1] in tags)) tags[m[1]] = decode(m[2]);
  const title = decode(head.match(/<title>([^<]*)<\/title>/i)?.[1] ?? '');
  // For the SEO checker: what search engines read on the page itself.
  const body = html.slice(head.length);
  const main = body.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? body;
  const text = decode(main.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const seo = {
    canonical: head.match(/<link rel="canonical" href="([^"]+)"/i)?.[1] ?? '',
    lang: html.match(/<html[^>]*\slang="([^"]+)"/i)?.[1] ?? '',
    h1: (body.match(/<h1[\s>]/gi) ?? []).length,
    imagesWithoutAlt: (body.match(/<img\b(?![^>]*\salt=)[^>]*>/gi) ?? []).length,
    words: text ? text.split(' ').length : 0,
    structuredData: /<script type="application\/ld\+json"/i.test(html),
    metaDescription: tags['description'] ?? '',
  };
  return json({
    path, status: res.status, title, ...seo,
    ogTitle: tags['og:title'] ?? '', description: tags['og:description'] ?? '', image: tags['og:image'] ?? '', autoImage: tags['og:image'] || tags['lb:share-image'] || '', imageAlt: tags['og:image:alt'] ?? '',
    siteName: tags['og:site_name'] ?? '', type: tags['og:type'] ?? '', card: tags['twitter:card'] ?? '', robots: tags['robots'] ?? '',
  }, 200);
};
