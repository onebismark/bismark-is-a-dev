import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { json, isEmail, clean, looksLikeGibberish, readBody, rateLimited, sendMail, sendTo, verifyTurnstile, fill } from '../../lib/api';
import { getContent } from '../../lib/content';

export const prerender = false;

const TOPIC_LABELS: Record<string, string> = {
  'web-development': 'Web Development',
  photography: 'Photography & Design',
  collaboration: 'Collaboration',
  'web-app': 'Web Application / Site',
  'web-utility': 'Browser Utility / Tool',
  design: 'Flyer & Digital Design',
  other: 'Other',
};

export const POST: APIRoute = async ({ request }) => {
  const body = await readBody(request);

  // Honeypot: real visitors never fill the hidden "website" field.
  if (clean(body.website)) return json({ ok: true, id: 'filtered' });
  if (rateLimited(request, 'contact')) return json({ error: 'Too many messages. Please try again in a few minutes.' }, 429);
  if (!(await verifyTurnstile(request, body))) return json({ error: 'Please complete the "I am human" check and try again.' }, 400);

  const source = body.source === 'contact-company' ? 'contact-company' : 'contact';
  const name = clean(body.name, 120);
  const email = clean(body.email, 254);
  const company = clean(body.company, 160);
  const rawSubject = clean(body.subject, 80);
  const message = clean(body.message, 5000);

  if (!name || !isEmail(email) || !message) {
    return json({ error: 'Please enter a valid name, email address, and message.' }, 400);
  }
  if (source === 'contact-company' && !rawSubject) return json({ error: 'Please select a service type.' }, 400);
  if (looksLikeGibberish(message)) return json({ error: 'Please enter a clear message.' }, 400);

  const topic = rawSubject ? TOPIC_LABELS[rawSubject] || rawSubject : '';

  // 1) Save to the database (shows up in the dashboard inbox)
  let saved = false;
  const db = serviceClient();
  if (db) {
    const { error } = await db.from('messages').insert({ source, name, email, company: company || null, subject: topic || null, message });
    if (error) console.error('[contact] db', error.message);
    else saved = true;
  }

  // 2) Email notification
  const subject = source === 'contact-company' ? `[Markmix Brief] ${name} — ${topic}` : topic ? `[${topic}] ${name}` : `New Message from ${name}`;
  const text = [
    `Page: https://lordbismark.me/${source}`,
    `Name / Org: ${name}`,
    `Email: ${email}`,
    ...(company && company !== name ? [`Organization: ${company}`] : []),
    ...(topic ? [`Topic / Service: ${topic}`] : []),
    '',
    message,
  ].join('\n');
  const mail = await sendMail({ subject, text, replyTo: email });

  if (!saved && !mail.ok) return json({ error: 'Failed to send message. Please email hello@lordbismark.me directly.' }, 502);

  // Auto-reply to the sender (editable in the dashboard under Auto-replies)
  const { emails } = await getContent();
  if (emails.contactAutoReply) {
    const vars = { name: name.split(' ')[0] || name, message, topic };
    await sendTo({ to: email, subject: fill(emails.contactSubject, vars), text: `${fill(emails.contactBody, vars)}\n\n${emails.signature}` });
  }
  return json({ ok: true });
};

export const ALL: APIRoute = () => json({ error: 'Method not allowed' }, 405);
