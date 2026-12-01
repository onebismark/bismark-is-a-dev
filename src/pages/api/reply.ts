import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { json, sendTo, clean } from '../../lib/api';
import { isAdminToken, bearer } from '../../lib/admin-auth';
import { getContent } from '../../lib/content';

export const prerender = false;

/** Reply to a contact message or guest author by email, from the dashboard (admin only). */
export const POST: APIRoute = async ({ request }) => {
  if (!(await isAdminToken(bearer(request)))) return json({ error: 'Unauthorized' }, 401);
  const db = serviceClient();
  if (!db) return json({ error: 'Not configured.' }, 503);
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = b.kind === 'guest' ? 'guest_submissions' : 'messages';
  const id = clean(b.id, 60);
  const subject = clean(b.subject, 200);
  const text = clean(b.text, 20_000);
  if (!subject || !text) return json({ error: 'Write a subject and a message.' }, 400);

  const { data: row } = await db.from(kind).select('email').eq('id', id).maybeSingle();
  if (!row?.email) return json({ error: 'Message not found.' }, 404);
  const { emails } = await getContent();
  const res = await sendTo({ to: row.email, subject, text: `${text}\n\n${emails.signature}` });
  if (!res.ok) return json({ error: res.skipped ? 'Email sending is not configured (RESEND_API_KEY).' : res.error || 'Could not send.' }, 502);
  await db.from(kind).update({ replied_at: new Date().toISOString() }).eq('id', id);
  return json({ ok: true });
};
