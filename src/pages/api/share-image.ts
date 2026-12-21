import type { APIRoute } from 'astro';
import { mediaPrefix } from '../../lib/share';

export const prerender = false;

/**
 * Any picture from your media library as a 1200×630 JPEG for link previews: /api/share-image?src=…
 * WhatsApp and some other apps don't show WebP or very large pictures, and every app crops
 * differently, so the picture is cropped once here (around faces and details) to the size they all expect.
 * Only pictures from your own media library are used.
 */
export const GET: APIRoute = async ({ url }) => {
  const src = url.searchParams.get('src') || '';
  const media = mediaPrefix();
  if (!media || !src.startsWith(media) || src.includes('..')) return new Response('Not found', { status: 404 });
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(8000) });
    if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '')) throw new Error(`source ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 15_000_000) throw new Error('too big');
    const { default: sharp } = await import('sharp');
    const jpg = await sharp(buf).rotate().resize(1200, 630, { fit: 'cover', position: 'attention' }).flatten({ background: '#09090e' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(jpg), {
      headers: { 'Content-Type': 'image/jpeg', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000' },
    });
  } catch (e) {
    console.error('[share-image]', e);
    return Response.redirect(src, 302);
  }
};
