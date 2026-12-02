import type { APIRoute } from 'astro';
import { listPages, getContent } from '../lib/content';
import { getPublishedPosts } from '../lib/supabase';
import { getAlbums } from '../lib/photos';

export const prerender = false;

const text = (html: string) =>
  html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

/** Search index used by /search (cached at the edge like the pages). */
export const GET: APIRoute = async () => {
  const [pages, posts, { tools, home }, albums] = await Promise.all([listPages(), getPublishedPosts(), getContent(), getAlbums()]);
  const items = [
    { t: home.metaTitle.split(/\s[—•|]\s/)[0], u: '/', k: 'Page', x: `${home.intro} ${home.roles.join(' ')}` },
    ...pages.filter((p) => !p.noindex).map((p) => ({ t: p.title.split(/\s[—•|]\s/)[0], u: `/${p.slug}`, k: 'Page', x: text(p.body_html).slice(0, 3000), d: p.description })),
    ...posts.map((p) => ({ t: p.title, u: `/blog/${p.slug}`, k: 'Post', x: `${p.excerpt ?? ''} ${p.content}`.replace(/[#*_`>\[\]()!-]/g, ' ').slice(0, 3000), d: p.excerpt ?? '' })),
    ...tools.items.map((t) => ({ t: t.name, u: t.href, k: 'Tool', x: t.text, d: t.text })),
    ...albums.map((a) => ({ t: a.title, u: `/photography/${a.slug}`, k: 'Album', x: `photography photos ${a.description}`, d: a.description })),
    { t: 'Photography', u: '/photography', k: 'Page', x: 'photography photos portraits monochrome gallery' },
    { t: 'Projects', u: '/projects', k: 'Page', x: 'projects work portfolio' },
    { t: 'Blog', u: '/blog', k: 'Page', x: 'blog posts articles notes' },
  ];
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
