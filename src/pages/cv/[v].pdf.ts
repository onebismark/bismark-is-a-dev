import type { APIRoute } from 'astro';
import { cvPdfResponse } from '../../lib/cv-pdf-route';

// /cv/academic.pdf and /cv/work.pdf
export const prerender = false;
export const GET: APIRoute = ({ params }) =>
  params.v === 'academic' || params.v === 'work' ? cvPdfResponse(params.v) : new Response('Not found', { status: 404 });
