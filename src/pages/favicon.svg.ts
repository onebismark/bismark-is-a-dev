import type { APIRoute } from 'astro';
import { iconAsSvg, iconHeaders } from '../lib/icons';

export const prerender = false;

export const GET: APIRoute = async () => new Response(await iconAsSvg(64), { headers: iconHeaders('image/svg+xml') });
