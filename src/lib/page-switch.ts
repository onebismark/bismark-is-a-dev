// Every page can be switched off in Dashboard → Pages. A switched-off page answers "not found",
// is left out of the sitemap, and links to it disappear from the menu, footer and homepage.
//
//   • Built-in sections: Blog, Photography, Projects, Search (site.pages), CV (cv.enabled and each
//     CV's own switch) and Learning log (til.show)
//   • Dashboard pages (About, Now, FAQ, Guest…): their Published switch
import { defaults, type SiteContent, type Link } from '../content/defaults';
import { reader } from './content';
import { cvSettings, cvPages } from './cv';

export type Section = 'blog' | 'photography' | 'projects' | 'search';

export const sectionOn = (content: SiteContent, s: Section) => (content.site.pages ?? defaults.site.pages)[s] !== false;

/** Which switch a site address belongs to, if it's a built-in section. */
function builtIn(path: string, content: SiteContent): boolean | null {
  if (path === '/blog' || path.startsWith('/blog/') || path === '/rss.xml') return sectionOn(content, 'blog');
  if (path === '/photography' || path.startsWith('/photography/')) return sectionOn(content, 'photography');
  if (path === '/projects' || path.startsWith('/projects/')) return sectionOn(content, 'projects');
  if (path === '/search' || path === '/search.json') return sectionOn(content, 'search');
  if (path === '/til') return content.til?.show !== false;
  if (path === '/cv' || path.startsWith('/cv/') || path === '/cv.pdf') return cvPages(cvSettings(content)).some((p) => p.show || p.download);
  return null;
}

let cache: { at: number; hidden: Set<string> } | null = null;
/** Dashboard pages that are switched off (Published off), checked at most every 30 seconds. */
export async function hiddenPages(): Promise<Set<string>> {
  if (cache && Date.now() - cache.at < 30_000) return cache.hidden;
  const hidden = new Set<string>();
  try {
    const db = reader();
    if (db) {
      const { data } = await db.from('pages').select('slug,published').eq('published', false);
      for (const p of (data ?? []) as { slug: string }[]) hidden.add(`/${p.slug}`);
    }
  } catch { /* keep links if the check fails */ }
  cache = { at: Date.now(), hidden };
  return hidden;
}

/** The site path of a link, or null for links to other websites. */
function sitePath(href: string): string | null {
  if (!href) return null;
  let h = href;
  if (/^https?:\/\/(www\.)?lordbismark\.me(\/|$)/i.test(h)) h = h.replace(/^https?:\/\/(www\.)?lordbismark\.me/i, '') || '/';
  if (!h.startsWith('/') || h.startsWith('//')) return null;
  return (h.split(/[?#]/)[0].replace(/\/+$/, '') || '/').toLowerCase();
}

/** Is this address on? (Other websites always are.) */
export function isOn(href: string, content: SiteContent, hidden: Set<string>): boolean {
  const path = sitePath(href);
  if (!path || path === '/') return true;
  const b = builtIn(path, content);
  if (b !== null) return b;
  return !hidden.has(path);
}

/** Keep only links to pages that are on. */
export const onLinks = <T extends Link>(links: T[] | undefined, content: SiteContent, hidden: Set<string>) =>
  (links ?? []).filter((l) => isOn(l.href, content, hidden));
