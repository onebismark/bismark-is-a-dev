import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { json, isEmail, clean, readBody, rateLimited, sendMail, sendTo, verifyTurnstile, fill, dashboardLink } from '../../lib/api';
import { getContent } from '../../lib/content';

export const prerender = false;

const CATEGORIES = new Set(['web-development', 'photography', 'ui-ux-design', 'technology', 'productivity', 'creativity', 'other']);

export const POST: APIRoute = async ({ request }) => {
  const b = await readBody(request);

  if (clean(b.company_url)) return json({ ok: true }); // honeypot
  if (rateLimited(request, 'guest', 3)) return json({ error: 'Too many submissions. Please try again later.' }, 429);
  if (!(await verifyTurnstile(request, b))) return json({ error: 'Please complete the "I am human" check and try again.' }, 400);

  const sub = {
    full_name: clean(b.fullname, 120),
    email: clean(b.email, 254),
    website: clean(b.website, 300) || null,
    bio: clean(b.bio, 600),
    title: clean(b.title, 200),
    category: clean(b.category, 60),
    excerpt: clean(b.excerpt, 400),
    content: clean(b.content, 60_000),
    topics: ([] as unknown[]).concat(b.topics ?? []).map((t) => clean(t, 40)).filter(Boolean).slice(0, 10),
    image_urls: clean(b.images, 3000).split(/\s+/).filter((u) => /^https?:\/\/\S+$/i.test(u)).slice(0, 10),
  };

  const words = sub.content.split(/\s+/).filter(Boolean).length;
  if (!sub.full_name || !isEmail(sub.email) || !sub.bio || !sub.title || !sub.excerpt || !sub.content) {
    return json({ error: 'Please fill in every required field with a valid email address.' }, 400);
  }
  if (sub.website && !/^https?:\/\//i.test(sub.website)) return json({ error: 'Your website must start with http:// or https://.' }, 400);
  if (!CATEGORIES.has(sub.category)) sub.category = 'other';
  if (words < 300) return json({ error: 'Please write at least 300 words (400 to 1,200 is ideal).' }, 400);
  if (words > 2000) return json({ error: 'Please keep it under 2,000 words (400 to 1,200 is ideal).' }, 400);
  if (!b.agreement) return json({ error: 'Please confirm that this is your original work.' }, 400);

  const db = serviceClient();
  if (!db) return json({ error: 'Submissions are not open yet. Please try again later.' }, 503);
  const { error } = await db.from('guest_submissions').insert(sub);
  if (error) {
    console.error('[guest] db', error.message);
    return json({ error: 'Could not save your submission. Please try again.' }, 500);
  }

  await sendMail({
    subject: `[Guest post] ${sub.title} — ${sub.full_name}`,
    text: `New guest post submission\n\nTitle: ${sub.title}\nBy: ${sub.full_name} <${sub.email}>\nCategory: ${sub.category}\nWords: ${words}\n\n${sub.excerpt}\n\nReview it at ${dashboardLink('/guest')}`,
    replyTo: sub.email,
  });

  const { emails } = await getContent();
  if (emails.guestAutoReply) {
    const vars = { name: sub.full_name.split(' ')[0] || sub.full_name, title: sub.title };
    await sendTo({ to: sub.email, subject: fill(emails.guestSubject, vars), text: `${fill(emails.guestBody, vars)}\n\n${emails.signature}` });
  }

  return json({ ok: true });
};

export const ALL: APIRoute = () => json({ error: 'Method not allowed' }, 405);
