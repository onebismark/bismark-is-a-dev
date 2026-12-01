import type { APIRoute } from 'astro';
import { serviceClient } from '../../../lib/supabase';
import { json, isEmail, clean, readBody, rateLimited, sendTo, verifyTurnstile } from '../../../lib/api';
import { getContent } from '../../../lib/content';

export const prerender = false;

/** Newsletter signup (double opt-in): saves as pending and emails a confirmation link. */
export const POST: APIRoute = async ({ request, url }) => {
  const b = await readBody(request);
  if (clean(b.company_url)) return json({ ok: true, message: 'Check your inbox to confirm.' });
  if (rateLimited(request, 'subscribe', 5)) return json({ error: 'Too many attempts. Please try again later.' }, 429);
  if (!(await verifyTurnstile(request, b))) return json({ error: 'Please complete the "I am human" check and try again.' }, 400);

  const email = clean(b.email, 254).toLowerCase();
  if (!isEmail(email)) return json({ error: 'Please enter a valid email address.' }, 400);
  const db = serviceClient();
  if (!db) return json({ error: 'Signups are not open yet.' }, 503);

  const { data: existing } = await db.from('subscribers').select('id,status,token').ilike('email', email).maybeSingle();
  if (existing?.status === 'confirmed') return json({ ok: true, message: "You're already subscribed. Thanks!" });

  let token = existing?.token as string | undefined;
  if (existing) {
    await db.from('subscribers').update({ status: 'pending' }).eq('id', existing.id);
  } else {
    const { data, error } = await db.from('subscribers').insert({ email }).select('token').single();
    if (error) { console.error('[subscribe]', error.message); return json({ error: 'Could not subscribe right now. Please try again.' }, 500); }
    token = data.token;
  }

  const { site, emails } = await getContent();
  const link = `${url.origin}/api/subscribe/confirm?token=${token}`;
  const sent = await sendTo({
    to: email,
    subject: `Confirm your subscription to ${site.defaultTitle}`,
    text: `Hi!\n\nPlease confirm you'd like to get new posts from ${site.defaultTitle} by email:\n\n${link}\n\nIf you didn't sign up, just ignore this email.\n\n${emails.signature}`,
  });
  if (!sent.ok) return json({ error: 'Could not send the confirmation email. Please try again later.' }, 502);
  return json({ ok: true, message: 'Almost done! Check your inbox and click the confirmation link.' });
};
