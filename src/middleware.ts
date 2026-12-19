import { defineMiddleware } from 'astro:middleware';
import { getContent } from './lib/content';
import { isOn } from './lib/page-switch';
import { isAdminToken } from './lib/admin-auth';
import { runPreview } from './lib/preview-scope';

// Built-in sections switched off in Dashboard → Pages (Blog, Photography, Projects, Search) answer
// "not found". The CV, learning log and dashboard pages handle their own switches.
const SECTIONS = /^\/(blog|photography|projects|search)(\/|$)|^\/(rss\.xml|search\.json)$/;
const NONE = new Set<string>();

// Dashboard previews: /preview/<any address>?t=… draws that address exactly as the live site does,
// with your unsaved drafts on top. Admins only; never cached or indexed. Without a valid token the
// preview page itself explains that the link expired.
const PREVIEW = /^\/preview(\/.*)?$/;
const PREVIEW_HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export const onRequest = defineMiddleware(async (ctx, next) => {
  if (ctx.isPrerendered) return next();
  const preview = ctx.url.pathname.match(PREVIEW);
  if (preview && ctx.request.method === 'GET') {
    const token = ctx.url.searchParams.get('t') || '';
    if (!(await isAdminToken(token))) return next();
    const target = (preview[1] || '/').replace(/\/{2,}/g, '/');
    if (PREVIEW.test(target) || /^\/(api|_astro|_image)(\/|$)/.test(target)) return next();
    return runPreview(token, async () => {
      const res = await ctx.rewrite(target);
      // Drawn in full here, so every part of the page reads the drafts.
      const body = await res.arrayBuffer();
      const headers = new Headers(res.headers);
      for (const [k, v] of Object.entries(PREVIEW_HEADERS)) headers.set(k, v);
      headers.delete('content-length');
      return new Response(body, { status: res.status, headers });
    });
  }
  const path = ctx.url.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (!SECTIONS.test(path)) return next();
  if (isOn(path, await getContent(), NONE)) return next();
  if (/\.(xml|json)$/.test(path)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } });
  return ctx.rewrite('/page-off');
});
