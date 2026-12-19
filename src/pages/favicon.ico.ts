import type { APIRoute } from 'astro';
import { iconAsPng, pngsToIco, iconHeaders } from '../lib/icons';

export const prerender = false;

/** Classic /favicon.ico (Google Search and older browsers look here). */
export const GET: APIRoute = async () => {
  const images = await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await iconAsPng(size, false, true) })));
  return new Response(new Uint8Array(pngsToIco(images)), { headers: iconHeaders('image/x-icon') });
};
