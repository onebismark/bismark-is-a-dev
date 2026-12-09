import { getContent } from './content';
import { cvSettings, cvPages, type CvId } from './cv';
import { cvPdf } from './cv-pdf';

/** The PDF of one CV version (made from the dashboard text), or your own uploaded file. */
export async function cvPdfResponse(id: CvId): Promise<Response> {
  const page = cvPages(cvSettings(await getContent())).find((p) => p.id === id);
  if (!page || (!page.show && !page.download)) return new Response('Not found', { status: 404 });
  if (page.pdf.startsWith('http')) return Response.redirect(page.pdf, 302);
  const bytes = await cvPdf(page.cv, 'https://lordbismark.me', page.label, page.href);
  const name = `${page.cv.name.replace(/[^A-Za-z0-9]+/g, '-')}-${page.label.replace(/[^A-Za-z0-9]+/g, '-')}.pdf`;
  return new Response(bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400',
    },
  });
}
