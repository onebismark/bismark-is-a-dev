import { createClient } from '@supabase/supabase-js';
import { db } from './db';

async function token() {
  const { data } = await db()!.auth.getSession();
  return data.session?.access_token ?? '';
}

/** Log an account event on the server (it emails you when it matters). Never throws. */
export async function reportEvent(event: string): Promise<void> {
  try {
    await fetch('/api/security', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ event }), keepalive: true });
  } catch { /* best effort */ }
}

/** The session id inside an access token (to recognise "this device" in the sign-in log). */
export function sessionIdOf(accessToken: string | undefined): string {
  try { return JSON.parse(atob(accessToken!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).session_id ?? ''; } catch { return ''; }
}

/** Log this sign-in once per session. */
export async function logSignIn(accessToken: string) {
  const sid = sessionIdOf(accessToken);
  const key = `lb-signin-logged:${sid}`;
  try { if (!sid || localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* ignore */ }
  await reportEvent('sign_in');
}

/**
 * Check a password without touching the current login: sign in on a throwaway client
 * that keeps nothing, then end that extra session.
 */
export async function checkPassword(email: string, password: string, captchaToken?: string): Promise<boolean> {
  const tmp = createClient(import.meta.env.PUBLIC_SUPABASE_URL!, import.meta.env.PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lb-verify-tmp' },
  });
  const { data, error } = await tmp.auth.signInWithPassword({ email, password, options: { captchaToken } });
  if (error || !data.session) return false;
  await tmp.auth.signOut({ scope: 'local' }).catch(() => undefined);
  return true;
}

const COMMON = ['password', 'qwerty', 'letmein', 'welcome', 'admin', 'iloveyou', 'monkey', 'dragon', 'football', 'baseball', 'abc123', 'master', 'sunshine', 'princess', 'login', 'passw0rd', 'lordbismark', 'bismark', 'markmix', 'ghana', 'kumasi'];

/** 0 (very weak) – 4 (strong), with a short tip. Small and dependency-free. */
export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string; tip: string } {
  if (!pw) return { score: 0, label: '', tip: '' };
  const lower = pw.toLowerCase();
  let bits = 0;
  const pool = (/[a-z]/.test(pw) ? 26 : 0) + (/[A-Z]/.test(pw) ? 26 : 0) + (/\d/.test(pw) ? 10 : 0) + (/[^A-Za-z0-9]/.test(pw) ? 33 : 0);
  bits = pw.length * Math.log2(Math.max(pool, 1));
  let tip = '';
  if (COMMON.some((w) => lower.includes(w))) { bits -= 30; tip = 'Avoid common words and your name.'; }
  if (/(.)\1{2,}/.test(pw)) { bits -= 15; tip ||= 'Avoid repeated characters like "aaa".'; }
  if (/(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|qwer|asdf|zxcv)/i.test(pw)) { bits -= 15; tip ||= 'Avoid sequences like "1234" or "qwer".'; }
  if (/^(19|20)\d{2}$|\b(19|20)\d{2}\b/.test(pw)) { bits -= 8; tip ||= 'Years are easy to guess.'; }
  if (pw.length < 10) tip = 'Use at least 10 characters.';
  else if (!tip && bits < 60) tip = 'Make it longer: a few random words work well.';
  const score = (bits < 28 ? 0 : bits < 45 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4) as 0 | 1 | 2 | 3 | 4;
  return { score: pw.length < 10 ? (Math.min(score, 1) as 0 | 1) : score, label: ['Very weak', 'Weak', 'Okay', 'Strong', 'Very strong'][score], tip };
}

/**
 * Has this password appeared in a data breach? Uses Have I Been Pwned's range API:
 * only the first 5 characters of the password's SHA-1 hash leave your browser.
 * Returns the number of times seen, or null if the check couldn't run.
 */
export async function timesBreached(pw: string): Promise<number | null> {
  try {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(pw));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const res = await fetch(`https://api.pwnedpasswords.com/range/${hex.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' } });
    if (!res.ok) return null;
    const line = (await res.text()).split('\n').find((l) => l.startsWith(hex.slice(5)));
    return line ? parseInt(line.split(':')[1], 10) || 0 : 0;
  } catch {
    return null;
  }
}

export async function recoveryApi(action: 'status' | 'generate' | 'use', code?: string): Promise<{ ok: boolean; data: any }> {
  const res = await fetch('/api/mfa-recovery', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ action, code }) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}
