// MXPass, the private offline password manager by Markmix Digital, served at /tools/mxpass.
// The page comes from the MXPass repo (see scripts/sync-mxpass.mjs); its assets live in public/tools/mxpass/.
// It is returned as-is (no site layout or scripts injected) with strict security headers.
import type { APIRoute } from 'astro';
import html from '../../vendor/mxpass/index.html?raw';

export const prerender = false;

const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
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
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
