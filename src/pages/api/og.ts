import type { APIRoute } from 'astro';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import syne800 from '@fontsource/syne/files/syne-latin-800-normal.woff?inline';
import mono400 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff?inline';
import { getContent } from '../../lib/content';

export const prerender = false;

const fromDataUrl = (u: string) => Buffer.from(u.slice(u.indexOf(',') + 1), 'base64');
const fonts = [
  { name: 'Syne', data: fromDataUrl(syne800), weight: 800 as const, style: 'normal' as const },
  { name: 'Mono', data: fromDataUrl(mono400), weight: 400 as const, style: 'normal' as const },
];

/** A picture from the media library as a square PNG data URL (any format), or '' if it can't be read. */
async function picture(src: string | undefined, px: number): Promise<string> {
  if (!src || !/^https:\/\//.test(src)) return '';
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(5000) });
    if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '')) return '';
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 5_000_000) return '';
    const { default: sharp } = await import('sharp');
    const png = await sharp(buf).rotate().resize(px, px, { fit: 'cover', position: 'attention' }).png().toBuffer();
    return `data:image/png;base64,${png.toString('base64')}`;
  } catch {
    return '';
  }
}

// Tiny element helper so we don't need JSX here.
type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });
const img = (src: string, style: Record<string, unknown>): Node => ({ type: 'img', props: { src, width: style.width, height: style.height, style } });

/** Branded 1200×630 share image: /api/og?title=…&kicker=… */
export const GET: APIRoute = async ({ url }) => {
  const { site, theme } = await getContent();
  const title = (url.searchParams.get('title') || site.defaultTitle).slice(0, 120);
  const kicker = (url.searchParams.get('kicker') || '').slice(0, 40);
  const accent = /^#[0-9a-f]{6}$/i.test(theme.dark.accent) ? theme.dark.accent : '#cfaa5a';
  const bg = /^#[0-9a-f]{6}$/i.test(theme.dark.bg) ? theme.dark.bg : '#09090e';
  const mark = (site.brandFirst || site.brandSecond || 'L').trim().charAt(0).toUpperCase();
  // Your photo on the right and your logo badge, both from the dashboard (Site).
  const [photo, badge] = await Promise.all([picture(site.avatarUrl, 520), picture(site.brandMarkShow !== false ? site.brandMarkImage : '', 96)]);
  const size = photo ? (title.length > 48 ? 44 : title.length > 24 ? 54 : 68) : (title.length > 60 ? 46 : title.length > 28 ? 58 : 74);

  try {
    const svg = await satori(
      el('div', {
        width: 1200, height: 630, display: 'flex', position: 'relative', background: bg, color: '#edeae2', fontFamily: 'Syne',
        backgroundImage: `radial-gradient(circle at 85% 10%, ${accent}33, transparent 45%)`,
      }, [
        el('div', { position: 'absolute', top: 64, left: 80, display: 'flex', alignItems: 'center', gap: 18, fontSize: 30 }, [
          badge
            ? img(badge, { width: 46, height: 46, borderRadius: 999 })
            : el('div', { width: 46, height: 46, borderRadius: 999, background: accent, color: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }, mark),
          el('div', { display: 'flex', gap: 10 }, [el('div', { display: 'flex' }, site.brandFirst), el('div', { display: 'flex', color: accent }, site.brandSecond)]),
        ]),
        ...(photo ? [el('div', { position: 'absolute', right: 80, top: 145, width: 270, height: 270, borderRadius: 999, display: 'flex', padding: 6, background: accent, boxShadow: `0 0 0 14px ${accent}22` }, [img(photo, { width: 258, height: 258, borderRadius: 999 })])] : []),
        el('div', { position: 'absolute', left: 80, right: photo ? 420 : 80, bottom: 128, display: 'flex', flexDirection: 'column', gap: 18 }, [
          ...(kicker ? [el('div', { display: 'flex', fontFamily: 'Mono', fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: accent }, kicker)] : []),
          el('div', { display: 'flex', fontSize: size, lineHeight: 1.1, letterSpacing: -1, color: '#ffffff' }, title),
        ]),
        el('div', { position: 'absolute', left: 80, right: 80, bottom: 56, display: 'flex', justifyContent: 'space-between', fontFamily: 'Mono', fontSize: 24, color: '#9d99ab' }, [
          el('div', { display: 'flex' }, 'lordbismark.me'),
          el('div', { display: 'flex' }, `${site.footerBrandFirst} ${site.footerBrandSecond}`),
        ]),
      ]) as unknown as Parameters<typeof satori>[0],
      { width: 1200, height: 630, fonts },
    );
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
    return new Response(new Uint8Array(png), {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800' },
    });
  } catch (e) {
    console.error('[og]', e);
    return Response.redirect(new URL('/profile-pic.webp', url), 302);
  }
};
