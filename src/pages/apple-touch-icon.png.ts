import type { APIRoute } from 'astro';
import { iconAsPng, iconHeaders } from '../lib/icons';

export const prerender = false;

/** iPhone/iPad home-screen icon (iOS adds its own rounded corners). */
export const GET: APIRoute = async () => new Response(new Uint8Array(await iconAsPng(180)), { headers: iconHeaders('image/png') });
