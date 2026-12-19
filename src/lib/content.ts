import { defaults, SETTINGS_KEYS, type SiteContent } from '../content/defaults';
import { MOVED_PATHS } from './moved.mjs';
import { markmix } from './markmix';
import seedPages from '../content/seed-pages.json';
import { publicClient, serviceClient } from './supabase';

export interface SitePage {
  slug: string;
  title: string;
  description: string;
  noindex: boolean;
  og_type: string;
  body_html: string;
  page_css: string;
  page_js: string;
  published: boolean;
  sort_order: number;
}

/** URLs that belong to code, so a CMS page can't take them over. */
export const RESERVED_SLUGS = ['', 'index', 'blog', 'tools', 'projects', 'api', 'dashboard', 'cms-dashboard', 'guest-admin', 'photography', '404', '_astro', '_image', 'sitemap-index.xml', 'robots.txt', 'rss.xml', 'search', 'search.json', 'preview', 'og', 'subscribe', 'chat', 'birthday', 'cv', 'cv.pdf', 'til', 'links', 'page-off'];

import { merge } from './content-merge';
export { merge };

// Server reads use the service key when available (so hidden pages can be detected), else the public key.
export const reader = () => serviceClient() ?? publicClient();

let cache: { at: number; value: SiteContent } | null = null;

async function loadDrafts(prefix: string): Promise<Record<string, unknown>> {
  const db = serviceClient();
  if (!db) return {};
  const { data } = await db.from('drafts').select('key,value').like('key', `${prefix}%`);
  return Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key.slice(prefix.length), r.value]));
}

/**
 * All site settings, merged over the defaults. Cached for a few seconds per server instance.
 * In preview mode, unpublished drafts from the dashboard are applied on top.
 */
/**
 * Saved menus and links may still point at pages that moved to the Markmix Digital website
 * (/services, /tools, /company…). The top menu drops them (this site is personal now); every other
 * link goes straight to the page on the Markmix site instead of through a redirect.
 */
function fixMovedLinks(content: SiteContent): SiteContent {
  const to = (href: string) => {
    const path = href.replace(/\/$/, '') || '/';
    return MOVED_PATHS[path] ? markmix(MOVED_PATHS[path]) : href;
  };
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
      if (typeof (o as { href?: unknown }).href === 'string') (o as { href: string }).href = to((o as { href: string }).href);
      return o;
    }
    return v;
  };
  const site = content.site as SiteContent['site'] & { nav?: { href: string }[] };
  const nav = Array.isArray(site.nav) ? site.nav.filter((l) => !MOVED_PATHS[(l?.href || '').replace(/\/$/, '')]) : site.nav;
  const out = walk(content) as SiteContent;
  if (nav) (out.site as typeof site).nav = walk(nav) as typeof site.nav;
  // Featured tools on the homepage are a list of links.
  const ts = (out.home as unknown as { toolsSection?: { featured?: string[] } }).toolsSection;
  if (ts?.featured) ts.featured = ts.featured.map(to);
  return out;
}

export async function getContent(opts: { preview?: boolean } = {}): Promise<SiteContent> {
  if (!opts.preview && cache && Date.now() - cache.at < 5_000) return cache.value;
  let saved: Record<string, unknown> = {};
  try {
    const db = reader();
    if (db) {
      const { data, error } = await db.from('settings').select('key,value').in('key', SETTINGS_KEYS);
      if (error) console.error('[content] settings', error.message);
      else saved = Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
    }
    if (opts.preview) saved = { ...saved, ...(await loadDrafts('settings:')) };
  } catch (e) {
    console.error('[content] settings', e);
  }
  const value = fixMovedLinks(Object.fromEntries(SETTINGS_KEYS.map((k) => [k, merge(defaults[k], saved[k])])) as unknown as SiteContent);
  if (!opts.preview) cache = { at: Date.now(), value };
  return value;
}

const seeds = seedPages as SitePage[];
export const defaultPages = seeds;

/** A CMS page by slug: the saved version if there is one, otherwise the built-in default. */
export async function getPage(slug: string, opts: { preview?: boolean } = {}): Promise<SitePage | null> {
  const clean = slug.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (RESERVED_SLUGS.includes(clean)) return null;
  const fallback = seeds.find((p) => p.slug === clean) ?? null;
  try {
    if (opts.preview) {
      const draft = (await loadDrafts(`page:${clean}`))[''] as SitePage | undefined;
      if (draft) return { ...(fallback ?? ({} as SitePage)), ...draft, slug: clean, published: true };
    }
    const db = reader();
    if (!db) return fallback;
    const { data, error } = await db.from('pages').select('*').eq('slug', clean).maybeSingle();
    if (error) { console.error('[content] page', error.message); return fallback; }
    if (data) return (data as SitePage).published ? (data as SitePage) : null; // hidden in the dashboard
    return fallback;
  } catch (e) {
    console.error('[content] page', e);
    return fallback;
  }
}

/** A redirect for this path, if one was set up in the dashboard. */
export async function getRedirect(path: string): Promise<{ to: string; permanent: boolean } | null> {
  try {
    const db = reader();
    if (!db) return null;
    const clean = '/' + path.replace(/^\/+|\/+$/g, '');
    const { data } = await db.from('redirects').select('to_path,permanent').eq('from_path', clean).maybeSingle();
    return data ? { to: (data as { to_path: string }).to_path, permanent: (data as { permanent: boolean }).permanent } : null;
  } catch {
    return null;
  }
}

/** Every visible page (saved + defaults), for sitemaps. */
export async function listPages(): Promise<SitePage[]> {
  const bySlug = new Map(seeds.map((p) => [p.slug, p]));
  try {
    const db = reader();
    if (db) {
      const { data } = await db.from('pages').select('slug,title,description,noindex,published,sort_order,og_type,body_html,page_css,page_js,updated_at');
      for (const p of (data ?? []) as SitePage[]) bySlug.set(p.slug, p);
    }
  } catch (e) {
    console.error('[content] pages', e);
  }
  return [...bySlug.values()].filter((p) => p.published).sort((a, b) => a.sort_order - b.sort_order);
}

/** CSS that overrides the theme colours the admin has set (blank values keep the defaults). */
export function themeCss(theme: SiteContent['theme']): string {
  const safe = (v: string) => (/^#[0-9a-f]{3,8}$|^rgba?\([\d\s.,%]+\)$/i.test(v.trim()) ? v.trim() : '');
  const block = (sel: string, c: SiteContent['theme']['dark']) => {
    const vars = [
      ['--bg', c.bg], ['--surface', c.surface], ['--text', c.text], ['--muted2', c.muted], ['--gold', c.accent],
    ].filter(([, v]) => safe(v || '')).map(([k, v]) => `${k}:${safe(v)}`);
    if (safe(c.accent || '')) vars.push(`--gold-soft:color-mix(in srgb, ${safe(c.accent)} 14%, transparent)`, `--border-h:color-mix(in srgb, ${safe(c.accent)} 40%, transparent)`);
    return vars.length ? `${sel}{${vars.join(';')}}` : '';
  };
  // html[data-theme=…] so a custom dark colour can never leak into light mode (and vice versa).
  return block('html[data-theme="dark"]', theme.dark) + block('html[data-theme="light"]', theme.light);
}
