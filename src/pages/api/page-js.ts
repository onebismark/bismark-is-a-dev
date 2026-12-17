import type { APIRoute } from 'astro';
import { getPage } from '../../lib/content';
import { isAdminToken } from '../../lib/admin-auth';
import { splitPageScripts } from '../../lib/page-script';

// The JavaScript of one dashboard page (see src/lib/page-script.ts).
// ?slug=contact&v=<fingerprint>  → published page, cached until it changes
// ?slug=contact&t=<preview token> → the unsaved draft, for the dashboard preview (admins only)
export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const slug = (url.searchParams.get('slug') ?? '').replace(/[^a-z0-9/_-]/gi, '').slice(0, 200);
  const token = url.searchParams.get('t');
  const preview = token ? await isAdminToken(token) : false;
  const page = slug ? await getPage(slug, { preview }) : null;
  const js = page ? splitPageScripts(page).js : '';
  return new Response(js || '/* no script */', {
    status: page ? 200 : 404,
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': preview ? 'private, no-store' : url.searchParams.get('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, s-maxage=60',
      'X-Robots-Tag': 'noindex',
    },
  });
};
