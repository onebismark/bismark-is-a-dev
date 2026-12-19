import type { APIRoute } from 'astro';
import { listPages, getContent } from '../lib/content';
import { getPublishedPosts, getProjects, projectSlug, hasStory } from '../lib/supabase';
import { tilNotes } from '../lib/til';
import { cvSettings, cvPages } from '../lib/cv';
import { getAlbumsWithPhotos } from '../lib/photos';
import { MOVED_PATHS } from '../lib/moved.mjs';
import { isOn } from '../lib/page-switch';

export const prerender = false;

interface Entry { loc: string; lastmod?: string; images?: string[] }
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const imagesIn = (text: string) => [...(text || '').matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)/g), ...(text || '').matchAll(/<img[^>]+src="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);

/** Every public page, with images, so Google finds new content (and your photos for Google Images). */
export const GET: APIRoute = async ({ site }) => {
  const base = (site?.href ?? 'https://lordbismark.me/').replace(/\/$/, '');
  const abs = (u: string) => (u.startsWith('/') ? base + u : u);
  const [pages, posts, content, albums, projects] = await Promise.all([listPages(), getPublishedPosts(), getContent(), getAlbumsWithPhotos(), getProjects()]);
  const til = tilNotes(content.til?.entries);
  const avatar = /^https?:\/\//.test(content.site.avatarUrl) ? content.site.avatarUrl : `${base}/profile-pic.webp`;
  const urls: Entry[] = [
    { loc: `${base}/`, images: [avatar] },
    { loc: `${base}/projects` },
    ...(projects ?? []).filter(hasStory).map((p) => ({ loc: `${base}/projects/${projectSlug(p)}`, images: [p.cover, ...(p.screenshots ?? [])].filter((x): x is string => !!x && /^https?:|^\//.test(x)) })),
    ...(content.cv?.seo?.noindex ? [] : cvPages(cvSettings(content)).filter((p) => p.show).map((p) => ({ loc: `${base}${p.href}` }))),
    ...(content.til?.show && !content.til.seo?.noindex && til.length ? [{ loc: `${base}/til`, lastmod: til[0].date || undefined }] : []),
    ...(content.links?.show !== false && !content.links?.seo?.noindex ? [{ loc: `${base}/links` }] : []),
    { loc: `${base}/blog`, lastmod: posts[0] ? (posts[0].updated_at || posts[0].published_at || '').slice(0, 10) || undefined : undefined },
    { loc: `${base}/photography` },
    ...albums.map((a) => ({ loc: `${base}/photography/${a.slug}`, images: a.photos.map((p) => p.url) })),
    // Pages that now redirect to the Markmix Digital site (/services, /company…) are left out.
    ...pages.filter((p) => !p.noindex && !(`/${p.slug}` in MOVED_PATHS)).map((p) => ({ loc: `${base}/${p.slug}`, lastmod: (p as { updated_at?: string }).updated_at?.slice(0, 10) })),
    ...posts.map((p) => ({
      loc: `${base}/blog/${p.slug}`,
      lastmod: (p.updated_at || p.published_at || '').slice(0, 10) || undefined,
      images: [...(p.cover_url ? [p.cover_url] : []), ...imagesIn(p.content)],
    })),
  ];
  // Sections switched off in Dashboard → Pages are left out.
  const live = urls.filter((u) => isOn(u.loc, content, new Set()));
  const seen = new Set<string>();
  const body = live
    .filter((u) => !seen.has(u.loc) && seen.add(u.loc))
    .map((u) => {
      const imgs = [...new Set((u.images ?? []).map(abs))].slice(0, 1000);
      return `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}${imgs.map((i) => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join('')}</url>`;
    })
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
