import type { APIRoute } from 'astro';
import { indexNowKey } from '../lib/indexnow';

export const prerender = false;

/** Proves to IndexNow that pings for this site come from its owner. */
export const GET: APIRoute = () => {
  const key = indexNowKey();
  return key
    ? new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } })
    : new Response('Not configured', { status: 404 });
};
