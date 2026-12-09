// Security headers for every page of lordbismark.me (added by integrations/dashboard-host.mjs as the
// first rule in Vercel's routing table). Checked with https://securityheaders.com.
//
// /mxdrive and /birthday are separate apps passed through from their own deployments, so they set
// their own headers and are left out here.

/** Where pages may load things from. Keep this list short: every entry is a place we trust. */
export function contentSecurityPolicy({ markmix = 'https://markmix-digital.vercel.app' } = {}) {
  const turnstile = 'https://challenges.cloudflare.com'; // the "I'm human" check on forms
  const supabase = 'https://*.supabase.co'; // database, sign-in and uploaded media
  return [
    "default-src 'self'",
    // Astro puts small scripts inside pages (and dashboard pages can have their own), hence 'unsafe-inline'.
    // The dashboard loads the Markmix dashboard from the Markmix site.
    `script-src 'self' 'unsafe-inline' ${turnstile} ${markmix}`,
    // The Markmix dashboard brings its own stylesheet and fonts from the Markmix site.
    `style-src 'self' 'unsafe-inline' ${markmix}`,
    "img-src 'self' data: blob: https:",
    `font-src 'self' data: ${markmix}`,
    "media-src 'self' blob: https:",
    `connect-src 'self' ${supabase} wss://*.supabase.co https://api.pwnedpasswords.com ${turnstile} ${markmix}`,
    `frame-src 'self' ${turnstile}`,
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
export const OWN_HEADERS = ['mxdrive', 'birthday'];
