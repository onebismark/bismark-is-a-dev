import type { APIRoute } from 'astro';
import { getContent } from '../lib/content';
import { defaults } from '../content/defaults';
import { cvPdf } from '../lib/cv-pdf';

// The CV as a PDF, always made from the current text in Dashboard → CV.
export const prerender = false;

export const GET: APIRoute = async () => {
  const content = await getContent();
  const cv = { ...defaults.cv, ...(content.cv ?? {}) };
  if (!cv.show) return new Response('Not found', { status: 404 });
  const bytes = await cvPdf(cv, 'https://lordbismark.me');
  const name = `${cv.name.replace(/[^A-Za-z0-9]+/g, '-')}-CV.pdf`;
  return new Response(bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400',
    },
  });
};
