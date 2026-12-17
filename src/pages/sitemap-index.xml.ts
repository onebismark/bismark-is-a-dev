import type { APIRoute } from 'astro';

// The sitemap moved to /sitemap.xml. Anything still asking for the old address is sent there.
export const prerender = false;
export const GET: APIRoute = () =>
  new Response(null, { status: 301, headers: { Location: 'https://lordbismark.me/sitemap.xml', 'Cache-Control': 'public, max-age=86400' } });
