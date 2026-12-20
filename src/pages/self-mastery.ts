import type { APIRoute } from 'astro';

export const prerender = false;

// Backup for /self-mastery (local dev and anywhere the edge rule in integrations/dashboard-host.mjs doesn't run).
// On Vercel the edge answers /self-mastery first, so this never even starts.
export const GET: APIRoute = () =>
  new Response(null, { status: 307, headers: { Location: 'https://reset.lordbismark.me', 'Cache-Control': 'public, max-age=0, must-revalidate', 'X-Robots-Tag': 'noindex, nofollow' } });
