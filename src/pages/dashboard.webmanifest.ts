import type { APIRoute } from 'astro';

export const prerender = false;

/** Install the dashboard as an app on your phone or computer. */
export const GET: APIRoute = async () => {
  const manifest = {
    name: 'lordbismark.me dashboard',
    short_name: 'Dashboard',
    id: '/dashboard',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#09090e',
    theme_color: '#09090e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Blog posts', url: '/dashboard/posts' },
      { name: 'Messages', url: '/dashboard/messages' },
      { name: 'Comments', url: '/dashboard/comments' },
      { name: 'Markmix Digital', url: '/dashboard/md' },
    ],
  };
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' },
  });
};
