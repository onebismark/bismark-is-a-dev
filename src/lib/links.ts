// Helpers for /links (the "link in bio" page).
import { defaults, type LinkItem, type LinksContent, type SiteContent } from '../content/defaults';
import { LINK_ICONS } from './link-icons';

export function linksSettings(content: SiteContent): LinksContent {
  const saved = (content.links ?? {}) as Partial<LinksContent>;
  return { ...defaults.links, ...saved, seo: { ...defaults.links.seo, ...(saved.seo ?? {}) } };
}

const today = () => new Date().toISOString().slice(0, 10);
const okDate = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '');

/** Rows to show now: not hidden, inside their start/end dates, with an address where one is needed. */
export function visibleItems(items: LinkItem[] | undefined): LinkItem[] {
  const now = today();
  return (items ?? []).filter((it) => {
    if (!it || it.hidden || !it.title?.trim()) return false;
    const s = okDate(it.start), e = okDate(it.end);
    if (s && now < s) return false;
    if (e && now > e) return false;
    if (it.type === 'header') return true;
    return Boolean(it.url && safeHref(it.url));
  });
}

/** Only web, email, phone and on-site addresses. */
export function safeHref(url: string): string | null {
  const u = url.trim();
  if (u.startsWith('/') && !u.startsWith('//')) return u;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(u)) return u;
  return null;
}
export const isExternal = (url: string) => /^https?:\/\//i.test(url);

const HOSTS: [RegExp, string][] = [
  [/(^|\.)wa\.me$|whatsapp\.com$/, 'whatsapp'], [/blacksky\.(community|app)$/, 'blacksky'], [/bsky\.app$/, 'bluesky'],
  [/github\.com$/, 'github'], [/linkedin\.com$/, 'linkedin'], [/youtube\.com$|youtu\.be$/, 'youtube'],
  [/instagram\.com$/, 'instagram'], [/tiktok\.com$/, 'tiktok'], [/(^|\.)x\.com$|twitter\.com$/, 'x'],
  [/threads\.(net|com)$/, 'threads'], [/facebook\.com$|fb\.com$/, 'facebook'], [/snapchat\.com$/, 'snapchat'],
  [/(^|\.)t\.me$|telegram\.(me|org)$/, 'telegram'], [/spotify\.com$/, 'spotify'], [/discord\.(gg|com)$/, 'discord'],
  [/reddit\.com$/, 'reddit'], [/pinterest\.com$/, 'pinterest'], [/twitch\.tv$/, 'twitch'], [/medium\.com$/, 'medium'],
  [/behance\.net$/, 'behance'], [/dribbble\.com$/, 'dribbble'], [/markmix-digital\.vercel\.app$/, 'markmix'],
];
const PATHS: [RegExp, string][] = [[/^\/projects/, 'grid'], [/^\/blog/, 'pen'], [/^\/cv/, 'doc'], [/^\/contact/, 'chat'], [/^\/photography/, 'camera'], [/^\/til/, 'pen']];

/** Which icon a row or social link uses. 'markmix' is drawn separately (the mx logo). */
export function iconFor(url: string | undefined, icon?: string): string | null {
  if (icon === 'none') return null;
  if (icon && icon !== 'auto' && (icon === 'markmix' || LINK_ICONS[icon])) return icon;
  const u = (url ?? '').trim();
  if (/^mailto:/i.test(u)) return 'email';
  if (u.startsWith('/')) return PATHS.find(([re]) => re.test(u))?.[1] ?? 'link';
  try {
    const host = new URL(u).hostname.replace(/^www\./, '');
    return HOSTS.find(([re]) => re.test(host))?.[1] ?? 'globe';
  } catch { return 'link'; }
}

/** The video ID from a YouTube address, for the thumbnail. */
export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/** A short, stable name for counting clicks in Analytics, e.g. "whatsapp" or "projects". */
export function clickKey(it: { title: string; url?: string }, i: number): string {
  const base = it.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return base || `item-${i + 1}`;
}

export const networkLabel = (n: string) => (n === 'markmix' ? 'Markmix Digital' : LINK_ICONS[n]?.label ?? n);
