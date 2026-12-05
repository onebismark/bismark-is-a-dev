import type { APIRoute } from 'astro';

export const prerender = false;

// Backup for /chat (local dev and anywhere the edge rule in integrations/dashboard-host.mjs doesn't run).
// On Vercel the edge answers /chat first, so this never even starts.
export const GET: APIRoute = () =>
  new Response(null, { status: 307, headers: { Location: 'https://blacksky.community/profile/did:plc:n2romueix7j5qqlc6n4263qv', 'Cache-Control': 'public, max-age=0, must-revalidate' } });
