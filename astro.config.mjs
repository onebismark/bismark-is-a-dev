// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import preact from '@astrojs/preact';
import dashboardHost from './integrations/dashboard-host.mjs';

// Photos uploaded in the dashboard live in Supabase Storage. Vercel resizes them on request
// (lordbismark.me/_vercel/image?url=…&w=…) and caches the result, so pages like /birthday get
// small, fast WebP/AVIF images instead of the full-size upload.
const supabaseHost = (() => { try { return new URL(process.env.PUBLIC_SUPABASE_URL || '').hostname; } catch { return ''; } })();

// Pages that used to be served as /page.html — keep old links working.
const legacy = ['about', 'colophon', 'colophon-uses', 'company', 'contact', 'contact-company', 'faq', 'guest',
  'now', 'privacy', 'projects', 'resources', 'sample-post', 'services', 'sitemap', 'terms', 'uses',
  'case-study-template', 'post-template', 'post-article-template', 'sample-post-2'];

export default defineConfig({
  site: 'https://lordbismark.me',
  trailingSlash: 'never',
  // Keep source whitespace: compression was gluing words to inline links ("as<strong>").
  // Vercel serves everything gzip/brotli-compressed anyway.
  compressHTML: false,
  // Styles go inside each page instead of a separate file: one less round trip before the first paint.
  build: { format: 'file', inlineStylesheets: 'always' },

  // Content pages render on demand and are cached at Vercel's edge (ISR), so dashboard edits
  // go live within a minute while visitors still get instant cached pages.
  output: 'static',
  adapter: vercel({
    imagesConfig: {
      sizes: [64, 128, 256, 320, 384, 480, 640, 828, 1080, 1600, 2048], // see src/lib/img.ts
      formats: ['image/avif', 'image/webp'],
      minimumCacheTTL: 31536000,
      domains: [],
      remotePatterns: [{ protocol: 'https', hostname: supabaseHost || '**.supabase.co' }],
    },
    isr: {
      expiration: 60,
      exclude: [/^\/api\/.+/, /^\/preview(\/.*)?$/],
      exposeErrBody: true,
      // Lets the dashboard's "Publish now" refresh cached pages instantly (optional).
      ...(process.env.ISR_BYPASS_TOKEN ? { bypassToken: process.env.ISR_BYPASS_TOKEN } : {}),
    },
  }),

  // Fast navigation without wasting mobile data: a page is fetched (and in Chromium browsers fully
  // prerendered) the moment someone points at or focuses its link, so the click is still near-instant.
  // (Fetching every visible link up front cost ~200 KB per visit on pages with a big footer.)
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  experimental: { clientPrerender: true },

  redirects: {
    '/index': '/',
    '/index.html': '/',
    '/index-blog': '/blog',
    // the dashboard used to live at /cms-dashboard and /guest-admin
    '/cms-dashboard': '/dashboard',
    '/cms-dashboard.html': '/dashboard',
    '/guest-admin': '/dashboard#guest',
    '/guest-admin.html': '/dashboard#guest',
    ...Object.fromEntries(legacy.map((p) => [`/${p}.html`, `/${p}`])),
  },

  vite: {
    build: {
      // Never put scripts inside pages: every script is a file, so the Content-Security-Policy can forbid
      // inline scripts (src/lib/security-headers.mjs). Other small files keep Vite's normal behaviour.
      assetsInlineLimit: (file) => (/\.(js|mjs)$/.test(file) ? false : undefined),
    },
  },
  integrations: [
    preact(), // only used by the dashboards
    dashboardHost(), // serves the dashboard on its own subdomain when DASHBOARD_HOST is set
  ],
});
