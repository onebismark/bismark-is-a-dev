import { defaults, SETTINGS_KEYS, type SiteContent } from '../content/defaults';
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
export const RESERVED_SLUGS = ['', 'index', 'blog', 'tools', 'projects', 'api', 'cms-dashboard', 'guest-admin', '404', '_astro', '_image', 'sitemap-index.xml', 'robots.txt'];

import { merge } from './content-merge';
export { merge };

// Server reads use the service key when available (so hidden pages can be detected), else the public key.
const reader = () => serviceClient() ?? publicClient();

let cache: { at: number; value: SiteContent } | null = null;

/** All site settings, merged over the defaults. Cached for a few seconds per server instance. */
export async function getContent(): Promise<SiteContent> {
  if (cache && Date.now() - cache.at < 5_000) return cache.value;
  let value: SiteContent = defaults;
  try {
    const db = reader();
    if (db) {
      const { data, error } = await db.from('settings').select('key,value').in('key', SETTINGS_KEYS);
      if (error) console.error('[content] settings', error.message);
      else {
        const saved = Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
        value = Object.fromEntries(SETTINGS_KEYS.map((k) => [k, merge(defaults[k], saved[k])])) as unknown as SiteContent;
      }
    }
  } catch (e) {
    console.error('[content] settings', e);
  }
  cache = { at: Date.now(), value };
  return value;
}

const seeds = seedPages as SitePage[];
export const defaultPages = seeds;

/** A CMS page by slug: the saved version if there is one, otherwise the built-in default. */
export async function getPage(slug: string): Promise<SitePage | null> {
  const clean = slug.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (RESERVED_SLUGS.includes(clean)) return null;
  const fallback = seeds.find((p) => p.slug === clean) ?? null;
  try {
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

/** Every visible page (saved + defaults), for sitemaps. */
export async function listPages(): Promise<SitePage[]> {
  const bySlug = new Map(seeds.map((p) => [p.slug, p]));
  try {
    const db = reader();
    if (db) {
      const { data } = await db.from('pages').select('slug,title,description,noindex,published,sort_order,og_type,body_html,page_css,page_js');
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
