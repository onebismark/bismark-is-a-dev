import { Resend } from 'resend';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;

export const clean = (v: unknown, max = 5000) => String(v ?? '').trim().slice(0, max);

export function looksLikeGibberish(text: string) {
  const t = text.trim();
  return /^[a-z0-9]{15,}$/i.test(t) || (!/\s/.test(t) && t.length > 24);
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const type = request.headers.get('content-type') || '';
  try {
    if (type.includes('application/json')) return (await request.json()) as Record<string, unknown>;
    const fd = await request.formData();
    const out: Record<string, unknown> = {};
    for (const [k, v] of fd.entries()) {
      if (k in out) out[k] = ([] as unknown[]).concat(out[k], v);
      else out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

/** Very small in-memory rate limit per serverless instance (best effort against bursts). */
const hits = new Map<string, number[]>();
export function rateLimited(request: Request, bucket: string, limit = 5, windowMs = 10 * 60_000) {
  const ip = `${bucket}:${request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'}`;
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > limit;
}

/**
 * Cloudflare Turnstile check. Passes when TURNSTILE_SECRET_KEY isn't set (feature off).
 * The token arrives in the cf-turnstile-response header (added by the site's script) or body.
 */
export async function verifyTurnstile(request: Request, body: Record<string, unknown> = {}): Promise<boolean> {
  const secret = import.meta.env.TURNSTILE_SECRET_KEY as string | undefined;
  if (!secret) return true;
  const token = request.headers.get('cf-turnstile-response') || String(body['cf-turnstile-response'] ?? '');
  if (!token) return false;
  try {
    const form = new URLSearchParams({ secret, response: token });
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    if (ip) form.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/** Replace {placeholders} in an email template. */
export const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

export const fromAddress = () => (import.meta.env.CONTACT_FROM_EMAIL as string) || 'Markmix Digital <hello@lordbismark.me>';
export const ownerAddress = () => (import.meta.env.CONTACT_TO_EMAIL as string) || 'iamlordbismark@gmail.com';

/** Send an email to anyone (auto-replies, newsletter confirmations, dashboard replies). */
export async function sendTo(opts: { to: string; subject: string; text: string; replyTo?: string; headers?: Record<string, string> }) {
  const key = import.meta.env.RESEND_API_KEY as string | undefined;
  if (!key) return { ok: false, skipped: true };
  const { data, error } = await new Resend(key).emails.send({
    from: fromAddress(), to: [opts.to], replyTo: opts.replyTo ?? ownerAddress(), subject: opts.subject, text: opts.text, headers: opts.headers,
  });
  if (error) console.error('[mail]', error);
  return { ok: !error, id: data?.id, error: error?.message };
}

export async function sendMail(opts: { subject: string; text: string; replyTo?: string }) {
  const key = import.meta.env.RESEND_API_KEY as string | undefined;
  if (!key) return { ok: false, skipped: true };
  const resend = new Resend(key);
  const { data, error } = await resend.emails.send({
    from: fromAddress(),
    to: [ownerAddress()],
    replyTo: opts.replyTo,
    subject: opts.subject,
    text: opts.text,
  });
  if (error) console.error('[mail]', error);
  return { ok: !error, id: data?.id };
}

/** The dashboard's address, for links in emails: dashboardLink('/guest'). */
export function dashboardLink(path = ''): string {
  const host = ((import.meta.env.DASHBOARD_HOST as string | undefined) || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return host ? `https://${host}${path || '/'}` : `https://lordbismark.me/dashboard${path}`;
}
