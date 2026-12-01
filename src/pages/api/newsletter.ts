import type { APIRoute } from 'astro';
import { Resend } from 'resend';
import { serviceClient } from '../../lib/supabase';
import { json, fromAddress, ownerAddress } from '../../lib/api';
import { isAdminToken, bearer } from '../../lib/admin-auth';
import { getContent } from '../../lib/content';

export const prerender = false;

/** Email a published post to every confirmed subscriber (admin only). */
export const POST: APIRoute = async ({ request, url }) => {
  if (!(await isAdminToken(bearer(request)))) return json({ error: 'Unauthorized' }, 401);
  const key = import.meta.env.RESEND_API_KEY as string | undefined;
  const db = serviceClient();
  if (!key || !db) return json({ error: 'Email sending is not configured (RESEND_API_KEY / service key).' }, 503);

  const { postId, test } = (await request.json().catch(() => ({}))) as { postId?: string; test?: boolean };
  const { data: post } = await db.from('posts').select('*').eq('id', postId ?? '').maybeSingle();
  if (!post || post.status !== 'published') return json({ error: 'Publish the post first.' }, 400);

  const { site, emails } = await getContent();
  const link = `${url.origin}/blog/${post.slug}`;
  const build = (token: string) => {
    const unsub = `${url.origin}/api/subscribe/unsubscribe?token=${token}`;
    return {
      from: fromAddress(),
      replyTo: ownerAddress(),
      subject: post.title,
      text: `${post.title}\n\n${post.excerpt ? post.excerpt + '\n\n' : ''}Read it here: ${link}\n\n${emails.signature}\n\n—\nYou're getting this because you subscribed at ${site.defaultTitle}.\nUnsubscribe: ${unsub}`,
      headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    };
  };
  const resend = new Resend(key);

  if (test) {
    const { error } = await resend.emails.send({ ...build('00000000-0000-0000-0000-000000000000'), to: [ownerAddress()], subject: `[Test] ${post.title}` });
    return error ? json({ error: error.message }, 502) : json({ ok: true, sent: 1, test: true });
  }

  const { data: subs } = await db.from('subscribers').select('email,token').eq('status', 'confirmed');
  const list = subs ?? [];
  let sent = 0;
  for (let i = 0; i < list.length; i += 100) {
    const batch = list.slice(i, i + 100).map((s: { email: string; token: string }) => ({ ...build(s.token), to: [s.email] }));
    const { error } = await resend.batch.send(batch);
    if (error) { console.error('[newsletter]', error); return json({ error: `Sent ${sent} of ${list.length}, then: ${error.message}` }, 502); }
    sent += batch.length;
  }
  await db.from('posts').update({ newsletter_sent_at: new Date().toISOString() }).eq('id', post.id);
  return json({ ok: true, sent });
};
