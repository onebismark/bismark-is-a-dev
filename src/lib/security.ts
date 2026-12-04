// Account security helpers for the dashboard: who is calling, sign-in log, alert emails, backup codes.
import { createHash, randomInt } from 'node:crypto';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { serviceClient } from './supabase';
import { sendTo, dashboardLink } from './api';

export type SecurityEvent =
  | 'sign_in' | 'password_changed' | 'email_change_requested' | 'mfa_enabled' | 'mfa_disabled'
  | 'backup_codes_created' | 'recovery_code_used' | 'signed_out_everywhere' | 'signed_out_others'
  | 'github_connected' | 'github_disconnected' | 'github_skips_2fa_on' | 'github_skips_2fa_off';

export const CLIENT_EVENTS: SecurityEvent[] = ['sign_in', 'password_changed', 'email_change_requested', 'mfa_enabled', 'mfa_disabled', 'signed_out_everywhere', 'signed_out_others', 'github_connected', 'github_disconnected', 'github_skips_2fa_on', 'github_skips_2fa_off'];

const LABELS: Record<SecurityEvent, string> = {
  sign_in: 'New sign-in to your dashboard',
  password_changed: 'Your dashboard password was changed',
  email_change_requested: 'A change of your sign-in email was requested',
  mfa_enabled: 'Two-factor login was turned on',
  mfa_disabled: 'Two-factor login was turned OFF',
  backup_codes_created: 'New 2FA backup codes were created',
  recovery_code_used: 'A 2FA backup code was used to sign in',
  signed_out_everywhere: 'You were signed out on every device',
  signed_out_others: 'Your other devices were signed out',
  github_connected: 'A GitHub account was connected as a way to sign in',
  github_disconnected: 'GitHub sign-in was disconnected',
  github_skips_2fa_on: 'GitHub sign-in no longer asks for your 2FA code',
  github_skips_2fa_off: 'GitHub sign-in asks for your 2FA code again',
};

/** The signed-in user behind a bearer token, if the token is genuine and the user is an admin. */
export async function adminFromToken(token: string | null): Promise<{ user: User; claims: Record<string, unknown>; db: SupabaseClient } | null> {
  const db = serviceClient();
  if (!db || !token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: admin } = await db.from('admins').select('user_id').eq('user_id', data.user.id).maybeSingle();
  if (!admin) return null;
  let claims: Record<string, unknown> = {};
  try { claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')); } catch { /* ignore */ }
  return { user: data.user, claims, db };
}

/** "Chrome on Windows" from a user-agent string. */
export function deviceName(ua: string): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'unknown system';
  return `${browser} on ${os}`;
}

/** Rough location from Vercel's edge headers (no IP address is stored). */
export function whereFrom(request: Request) {
  const dec = (v: string | null) => { try { return v ? decodeURIComponent(v) : ''; } catch { return v ?? ''; } };
  return { city: dec(request.headers.get('x-vercel-ip-city')).slice(0, 80), country: (request.headers.get('x-vercel-ip-country') || '').slice(0, 2) };
}

/** Record an event and email the account owner when it matters. */
export async function recordEvent(db: SupabaseClient, user: User, event: SecurityEvent, request: Request, sessionId?: string) {
  const device = deviceName(request.headers.get('user-agent') || '');
  const { city, country } = whereFrom(request);
  let alert = event !== 'sign_in';

  if (event === 'sign_in') {
    // Only email about sign-ins from a device + country not seen in the last 90 days.
    const since = new Date(Date.now() - 90 * 864e5).toISOString();
    const { data: seen } = await db.from('security_events').select('id').eq('user_id', user.id).eq('event', 'sign_in').eq('device', device).eq('country', country).gte('created_at', since).limit(1);
    const { count } = await db.from('security_events').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('event', 'sign_in');
    alert = (count ?? 0) > 0 && !(seen && seen.length);
  }

  const { error } = await db.from('security_events').insert({ user_id: user.id, event, session_id: sessionId || null, device, city, country });
  if (error) {
    if (error.code === '23505') return { logged: false, duplicate: true }; // this session's sign-in is already logged
    console.error('[security]', error.message);
  }

  if (alert && user.email) {
    const place = [city, country].filter(Boolean).join(', ') || 'an unknown location';
    const when = new Date().toUTCString();
    await sendTo({
      to: user.email,
      subject: `Security alert: ${LABELS[event]}`,
      text: `${LABELS[event]}.\n\nWhen: ${when}\nDevice: ${device}\nWhere (approximate): ${place}\n\nIf this was you, there's nothing to do.\n\nIf it wasn't you: open ${dashboardLink('/account')}, reset your password, click "Sign out everywhere", and make sure two-factor login is on. If you can't sign in, use "Forgot password?" on the sign-in page.`,
    }).catch(() => undefined);
  }
  return { logged: !error, alerted: alert };
}

// ── 2FA backup codes ────────────────────────────────────────────
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export const normaliseCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashCode = (userId: string, code: string) => createHash('sha256').update(`${userId}:${normaliseCode(code)}`).digest('hex');

export function newCodes(n = 10): string[] {
  return Array.from({ length: n }, () => {
    const raw = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
}
