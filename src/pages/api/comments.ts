import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { json, clean, isEmail, readBody, rateLimited, sendMail, verifyTurnstile, dashboardLink } from '../../lib/api';

export const prerender = false;

/** New blog comment: saved as pending until approved in the dashboard. */
export const POST: APIRoute = async ({ request }) => {
  const b = await readBody(request);
  if (clean(b.company_url)) return json({ ok: true }); // honeypot
  if (rateLimited(request, 'comments', 5)) return json({ error: 'Too many comments. Please try again later.' }, 429);
  if (!(await verifyTurnstile(request, b))) return json({ error: 'Please complete the "I am human" check and try again.' }, 400);

  const post_slug = clean(b.post_slug, 120);
  const name = clean(b.name, 80);
  const email = clean(b.email, 254);
  const body = clean(b.body, 4000);
  if (!name || !body) return json({ error: 'Please enter your name and a comment.' }, 400);
  if (email && !isEmail(email)) return json({ error: 'That email address looks wrong (or leave it blank).' }, 400);
  if ((body.match(/https?:\/\//g) ?? []).length > 3) return json({ error: 'Please include fewer links.' }, 400);

  const db = serviceClient();
  if (!db) return json({ error: 'Comments are not open yet.' }, 503);
  const { data: post } = await db.from('posts').select('title,status,published_at').eq('slug', post_slug).maybeSingle();
  if (!post || post.status !== 'published' || (post.published_at && new Date(post.published_at) > new Date())) return json({ error: 'This post is not open for comments.' }, 404);

  const { error } = await db.from('comments').insert({ post_slug, name, email: email || null, body });
  if (error) { console.error('[comments]', error.message); return json({ error: 'Could not save your comment. Please try again.' }, 500); }

  await sendMail({
    subject: `[Comment] ${name} on "${post.title}"`,
    text: `${name}${email ? ` <${email}>` : ''} commented on "${post.title}":\n\n${body}\n\nApprove or remove it: ${dashboardLink('/comments')}`,
    replyTo: email || undefined,
  });
  return json({ ok: true });
};

export const ALL: APIRoute = () => json({ error: 'Method not allowed' }, 405);
