// MXPass, the private offline password manager by Markmix Digital, served at /tools/mxpass.
// It runs on its own: the page comes from the MXPass repo unchanged (see scripts/sync-mxpass.mjs),
// with no site layout, scripts or analytics. Its assets live in public/tools/mxpass/ and its offline
// worker (public/tools/mxpass-sw.js) caches only those files, so it works without internet.
// Privacy: the CSP blocks the page from making any network request (connect-src 'none'). Optional cloud
// storage (off by default) runs in a separate connector page, /tools/mxpass/cloud, the only allowed frame.
import type { APIRoute } from 'astro';
import html from '../../vendor/mxpass/index.html?raw';

export const prerender = false;

const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "frame-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

export const GET: APIRoute = () =>
  new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': CSP,
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
