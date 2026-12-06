// MXPass cloud connector (optional, off by default in MXPass). Only loaded inside MXPass, or as its
// sign-in window, when the user turns cloud storage on. It moves the encrypted vault file to and from
// the user's own Dropbox / Google Drive / OneDrive / WebDAV account. Synced from the MXPass repo.
import type { APIRoute } from 'astro';
import html from '../../../vendor/mxpass/cloud.html?raw';

export const prerender = false;

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  'connect-src https: http://localhost:* http://127.0.0.1:*', // the user's cloud / WebDAV server (encrypted file only)
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "frame-ancestors 'self'",
].join('; ');

export const GET: APIRoute = () =>
  new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': CSP,
      'X-Frame-Options': 'SAMEORIGIN',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
