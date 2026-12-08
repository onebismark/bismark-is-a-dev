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
  build: { format: 'file' },

  // Content pages render on demand and are cached at Vercel's edge (ISR), so dashboard edits
  // go live within a minute while visitors still get instant cached pages.
  output: 'static',
  adapter: vercel({
    imagesConfig: {
      sizes: [320, 480, 640, 828, 1080, 1600, 2048],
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

  // Instant navigation: prefetch every link as it scrolls into view, and in
  // Chromium browsers fully prerender it (Speculation Rules) so the click is immediate.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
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

  integrations: [
    preact(), // only used by the dashboards
    dashboardHost(), // serves the dashboard on its own subdomain when DASHBOARD_HOST is set
  ],
});
