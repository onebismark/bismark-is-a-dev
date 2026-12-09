import type { APIRoute } from 'astro';
import { cvPdfResponse } from '../lib/cv-pdf-route';

// The general CV as a PDF, always made from the current text in Dashboard → CV.
export const prerender = false;
export const GET: APIRoute = () => cvPdfResponse('general');
