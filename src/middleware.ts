import { defineMiddleware } from 'astro:middleware';
import { getContent } from './lib/content';
import { isOn } from './lib/page-switch';

// Built-in sections switched off in Dashboard → Pages (Blog, Photography, Projects, Search) answer
// "not found". The CV, learning log and dashboard pages handle their own switches.
const SECTIONS = /^\/(blog|photography|projects|search)(\/|$)|^\/(rss\.xml|search\.json)$/;
const NONE = new Set<string>();

export const onRequest = defineMiddleware(async (ctx, next) => {
  if (ctx.isPrerendered) return next();
  const path = ctx.url.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (!SECTIONS.test(path)) return next();
  if (isOn(path, await getContent(), NONE)) return next();
  if (/\.(xml|json)$/.test(path)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } });
  return ctx.rewrite('/page-off');
});
