import type { APIRoute } from 'astro';
import { getContent } from '../lib/content';

export const prerender = false;

/** Lets phones "Add to Home Screen" with your name, icon and colours. */
export const GET: APIRoute = async () => {
  const { site, theme } = await getContent();
  const bg = /^#[0-9a-f]{6}$/i.test(theme.dark.bg) ? theme.dark.bg : '#09090e';
  const manifest = {
    name: site.defaultTitle,
    short_name: `${site.brandFirst} ${site.brandSecond}`.trim().slice(0, 24) || 'Lord Bismark',
    description: site.description,
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: bg,
    theme_color: bg,
    lang: 'en',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' },
  });
};
