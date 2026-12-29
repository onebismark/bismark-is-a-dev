// MXPass cloud sign-in broker.
//
// Google Drive, Dropbox and OneDrive only let registered apps sign people in, and Google needs a secret for
// that. The secrets stay here on the server (Vercel environment variables); MXPass never sees them.
//
//   1. MXPass makes a random `state` ("gdrive.<random>") and a PKCE check value, and asks /start for the
//      provider's sign-in address. It opens that page (a browser tab, or the phone's browser).
//   2. The person signs in on the provider's own page. The provider sends a one-time code to /callback,
//      which parks it (keyed by a hash of `state`) and tells the person to go back to MXPass.
//   3. MXPass, which has been asking /finish every few seconds, collects the code with its check value;
//      this server swaps it for tokens and hands them straight to MXPass. Nothing is kept.
//   4. When a token expires, MXPass asks /refresh for a new one.
// Vault files never pass through this server: MXPass talks to the provider directly.
export const PROVIDERS = ['gdrive', 'dropbox', 'onedrive'] as const;
export type OAuthProvider = (typeof PROVIDERS)[number];

export const REDIRECT_URI = 'https://lordbismark.me/api/mxpass/oauth/callback';

const env = (k: string) => ((import.meta.env as Record<string, string | undefined>)[k] || (typeof process !== 'undefined' ? process.env[k] : undefined) || '').trim();

interface Conf { id: string; secret: string; auth: string; token: string; scope?: string; extra?: Record<string, string> }
export function conf(p: OAuthProvider): Conf | null {
  const c: Record<OAuthProvider, Conf> = {
    gdrive: {
      id: env('MXPASS_GOOGLE_CLIENT_ID'), secret: env('MXPASS_GOOGLE_CLIENT_SECRET'),
      auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
      // drive.file: only files MXPass creates or opens. No Google review needed, no access to anything else.
      scope: 'https://www.googleapis.com/auth/drive.file',
      extra: { access_type: 'offline', prompt: 'consent select_account', include_granted_scopes: 'true' },
    },
    dropbox: {
      id: env('MXPASS_DROPBOX_APP_KEY'), secret: env('MXPASS_DROPBOX_APP_SECRET'),
      auth: 'https://www.dropbox.com/oauth2/authorize', token: 'https://api.dropboxapi.com/oauth2/token',
      extra: { token_access_type: 'offline', force_reapprove: 'false' },
    },
    onedrive: {
      id: env('MXPASS_MICROSOFT_CLIENT_ID'), secret: env('MXPASS_MICROSOFT_CLIENT_SECRET'),
      auth: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
      scope: 'Files.ReadWrite User.Read offline_access',
      extra: { prompt: 'select_account', response_mode: 'query' },
    },
  };
  const x = c[p];
  return x && x.id && x.secret ? x : null;
}
export const available = () => PROVIDERS.filter((p) => conf(p));

/** Google's file picker (lets people hand MXPass a vault that's already in their Drive). Not secret: the API
 *  key is restricted to the Picker API and to lordbismark.me pages; the app ID is the Cloud project number. */
export function pickerConf() {
  const key = env('MXPASS_GOOGLE_API_KEY');
  const appId = env('MXPASS_GOOGLE_APP_ID');
  return conf('gdrive') && key && /^\d{6,20}$/.test(appId) ? { key, appId } : null;
}
/** Parked picker results are stored with this prefix, so they can never be mistaken for a sign-in code. */
export const PICK_PREFIX = 'pick:';

export const isProvider = (p: unknown): p is OAuthProvider => typeof p === 'string' && (PROVIDERS as readonly string[]).includes(p);
/** state = "<provider>.<43+ url-safe random characters>" */
export const stateProvider = (s: string): OAuthProvider | null => {
  const m = /^(gdrive|dropbox|onedrive)\.[A-Za-z0-9_-]{32,128}$/.exec(s || '');
  return m ? (m[1] as OAuthProvider) : null;
};
export const validChallenge = (c: string) => /^[A-Za-z0-9_-]{43,128}$/.test(c || '');
export const validVerifier = (v: string) => /^[A-Za-z0-9._~-]{43,128}$/.test(v || '');

export async function sha256hex(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function authUrl(p: OAuthProvider, state: string, challenge: string) {
  const c = conf(p)!;
  const q = new URLSearchParams({
    client_id: c.id, redirect_uri: REDIRECT_URI, response_type: 'code', state,
    code_challenge: challenge, code_challenge_method: 'S256', ...(c.scope ? { scope: c.scope } : {}), ...(c.extra || {}),
  });
  return `${c.auth}?${q}`;
}

export interface Tokens { access_token: string; refresh_token?: string; expires_in?: number }

async function tokenCall(p: OAuthProvider, body: Record<string, string>): Promise<Tokens> {
  const c = conf(p)!;
  const res = await fetch(c.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, ...body, ...(c.scope && p === 'onedrive' ? { scope: c.scope } : {}) }),
    signal: AbortSignal.timeout(15000),
  });
  const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || typeof j.access_token !== 'string') {
    const why = String(j.error_description || j.error || `error ${res.status}`).slice(0, 200);
    throw Object.assign(new Error(why), { status: res.status, code: String(j.error || '') });
  }
  return { access_token: j.access_token, refresh_token: typeof j.refresh_token === 'string' ? j.refresh_token : undefined, expires_in: Number(j.expires_in) || 3600 };
}

export const exchange = (p: OAuthProvider, code: string, verifier: string) =>
  tokenCall(p, { grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI, code_verifier: verifier });
export const refresh = (p: OAuthProvider, refreshToken: string) =>
  tokenCall(p, { grant_type: 'refresh_token', refresh_token: refreshToken });
