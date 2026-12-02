import type { APIRoute } from 'astro';
import { iconAsPng, iconHeaders } from '../lib/icons';

export const prerender = false;

const SIZES: Record<string, { size: number; maskable: boolean }> = {
  '192': { size: 192, maskable: false },
  '512': { size: 512, maskable: false },
  'maskable-512': { size: 512, maskable: true },
};

/** App icons used by site.webmanifest: /icon-192.png, /icon-512.png, /icon-maskable-512.png */
export const GET: APIRoute = async ({ params }) => {
  const spec = SIZES[params.name ?? ''];
  if (!spec) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(await iconAsPng(spec.size, spec.maskable)), { headers: iconHeaders('image/png') });
};
