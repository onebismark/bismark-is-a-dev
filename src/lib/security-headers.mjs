import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

// Security headers for every page of lordbismark.me (added by integrations/dashboard-host.mjs as the
// first rule in Vercel's routing table). Checked with https://securityheaders.com.
//
// /mxdrive and /birthday are separate apps passed through from their own deployments, so they set
// their own headers and are left out here.

/**
 * Inline scripts are not allowed (no 'unsafe-inline'): every script is a file. The only exceptions are
 * the small scripts Astro itself writes into pages with interactive parts (the dashboard), allowed by
 * their exact SHA-256 fingerprints, worked out here from the installed Astro so they stay right after
 * upgrades.
 */
export async function astroScriptHashes() {
  const req = createRequire(import.meta.url);
  const runtime = (name) => req.resolve(`@astrojs/runtime/_internal/${name}`, { paths: [req.resolve('astro/package.json')] });
  const files = ['server/astro-island.prebuilt.js', ...['idle', 'load', 'media', 'only', 'visible'].map((d) => `client/${d}.prebuilt.js`)];
  const hashes = [];
  for (const f of files) {
    const { default: code } = await import(runtime(f));
    hashes.push(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  }
  // The theme script written into every page's <head> (src/lib/theme-init.js).
  const theme = readFileSync(new URL('./theme-init.js', import.meta.url), 'utf8');
  hashes.push(`'sha256-${createHash('sha256').update(theme).digest('base64')}'`);
  return hashes;
}

/** Where pages may load things from. Keep this list short: every entry is a place we trust. */
export function contentSecurityPolicy({ markmix = 'https://markmix-digital.vercel.app', scriptHashes = [] } = {}) {
  const turnstile = 'https://challenges.cloudflare.com'; // the "I'm human" check on forms
  const supabase = 'https://*.supabase.co'; // database, sign-in and uploaded media
  const radio = 'https://radio.lordbismark.me'; // what's playing, for the Markmix Radio player in posts
  return [
    "default-src 'self'",
    // Scripts only from files on this site (no inline code), plus Astro's own island scripts by fingerprint,
    // the speculation rules that make links open instantly, Turnstile, and the Markmix dashboard package.
    `script-src 'self' ${scriptHashes.join(' ')} 'inline-speculation-rules' ${turnstile} ${markmix}`.replace(/\s+/g, ' '),
    // The Markmix dashboard brings its own stylesheet and fonts from the Markmix site.
    `style-src 'self' 'unsafe-inline' ${markmix}`,
    "img-src 'self' data: blob: https:",
    `font-src 'self' data: ${markmix}`,
    "media-src 'self' blob: https:",
    `connect-src 'self' ${supabase} ${radio} wss://*.supabase.co https://api.pwnedpasswords.com https://api.github.com ${turnstile} ${markmix}`, // GitHub: MXPass download counts in the dashboard
    // The Markmix dashboard's Live preview shows the Markmix site's /preview pages in a frame.
    `frame-src 'self' ${turnstile} ${markmix}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export function securityHeaders(opts = {}) {
  return {
    'Content-Security-Policy': contentSecurityPolicy(opts),
    // Don't let other sites show these pages inside a frame (clickjacking).
    'X-Frame-Options': 'SAMEORIGIN',
    // Browsers must trust the declared file type.
    'X-Content-Type-Options': 'nosniff',
    // Other sites see only "lordbismark.me" when someone follows a link, never the full address.
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // Features this site never uses are switched off.
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  };
}

/** Paths that are other apps passed through to their own deployments (they send their own headers). */
export const OWN_HEADERS = ['mxdrive', 'birthday', 'api/mxpass/oauth']; // these set their own (the MXPass sign-in page has its own strict CSP)
