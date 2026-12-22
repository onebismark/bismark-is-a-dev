// Link previews: what WhatsApp, Blacksky, X, LinkedIn, Facebook and Slack show when someone shares a page.
// Shared by the page layout (meta tags) and the dashboard (Share previews), so both build the same thing.
import type { ShareContent, ShareOverride, SiteSettings, ThemeContent } from '../content/defaults';

/** "/blog/post/", "https://lordbismark.me/blog/post?x=1" and "blog/post" all become "/blog/post". */
export function sharePath(input: string): string {
  let p = String(input || '').trim();
  p = p.replace(/^https?:\/\/(www\.)?lordbismark\.me/i, '');
  p = p.replace(/[?#].*$/, '').replace(/\.html$/, '');
  if (!p.startsWith('/')) p = '/' + p;
  p = p.replace(/\/{2,}/g, '/').replace(/\/$/, '');
  return p || '/';
}

/** Your saved words and picture for this address, if any. */
export function shareFor(share: ShareContent | undefined, path: string): Partial<ShareOverride> {
  const want = sharePath(path).toLowerCase();
  return share?.pages?.find((o) => o?.path && sharePath(o.path).toLowerCase() === want) ?? {};
}

/**
 * Whether a page's link preview carries a picture. Text-only by default; a page shows one when you
 * choose a picture for it or switch its picture on, or when pictures are on for the whole site.
 */
export function showPicture(share: ShareContent | undefined, custom: Partial<ShareOverride>): boolean {
  if (custom.picture === 'off') return false;
  if (custom.picture === 'on' || isImageUrl(custom.image)) return true;
  return share?.pictures === 'on';
}

const clean = (s: unknown) => (typeof s === 'string' ? s.trim() : '');
export const isImageUrl = (s: unknown) => /^https:\/\/\S+$/.test(clean(s)) || (!!mediaPrefix() && clean(s).startsWith(mediaPrefix()));

/**
 * Short code that changes whenever the look of the made-for-you images changes (photo, logo,
 * colours, background, footer words). It goes in the image address, so apps that cache previews
 * fetch the new picture instead of showing the old one.
 */
export function cardVersion(share: ShareContent | undefined, site: SiteSettings, theme: ThemeContent): string {
  const key = JSON.stringify([share?.card ?? {}, site.avatarUrl, site.brandMarkImage, site.brandMarkShow, site.brandFirst, site.brandSecond, site.footerBrandFirst, site.footerBrandSecond, theme.dark?.accent, theme.dark?.bg]);
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Address of the made-for-you image for a title and small label. */
export function ogImagePath(title: string, kicker: string, v: string, photo: '' | 'on' | 'off' = ''): string {
  const q = new URLSearchParams({ title: title.slice(0, 120) });
  if (kicker.trim()) q.set('kicker', kicker.trim().slice(0, 40));
  // This page's choice about your photo on the card (otherwise the site setting decides).
  if (photo === 'on' || photo === 'off') q.set('photo', photo === 'on' ? '1' : '0');
  if (v) q.set('v', v);
  return `/api/og?${q.toString()}`;
}

/** Start of every address in your media library (Supabase storage). */
export function mediaPrefix(): string {
  const base = String(import.meta.env.PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  return base ? `${base}/storage/v1/object/public/` : '';
}

/**
 * A picture for link previews. Pictures from your media library go through /api/share-image,
 * which turns them into a 1200×630 JPEG every app shows. Returns the address and whether its size is known.
 */
export function previewImage(src: string, site: URL | string): { url: string; sized: boolean } {
  const media = mediaPrefix();
  if (media && src.startsWith(media)) {
    const v = src.split('/').pop()?.slice(0, 40) ?? '';
    return { url: new URL(`/api/share-image?${new URLSearchParams({ src, v }).toString()}`, site).href, sized: true };
  }
  return { url: src, sized: false };
}

/** Limits that keep previews from being cut off in most apps. */
export const SHARE_LIMITS = { title: 70, description: 200, kicker: 40, alt: 420 } as const;
