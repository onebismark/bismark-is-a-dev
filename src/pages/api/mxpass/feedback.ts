// lordbismark.me/api/mxpass/feedback: the "Send feedback" form inside the MXPass apps.
// Saved to the dashboard's Messages (source "mxpass") and emailed to hello@lordbismark.me.
// Only what the person typed is kept, plus the app version and platform if they left that box ticked.
import type { APIRoute } from 'astro';
import { serviceClient } from '../../../lib/supabase';
import { clean, isEmail, readBody, rateLimited, sendTo, dashboardLink } from '../../../lib/api';
import { isVersion, MXPASS_PLATFORMS, MX_CORS, mxReply } from '../../../lib/mxpass';

export const prerender = false;

const KINDS: Record<string, string> = { feedback: 'Feedback', bug: 'Problem report', question: 'Question', idea: 'Feature idea' };
const PLATFORM_NAMES: Record<string, string> = { web: 'Web', android: 'Android', windows: 'Windows' };

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: MX_CORS });

export const POST: APIRoute = async ({ request }) => {
  const body = await readBody(request);
  if (clean(body.website)) return mxReply({ ok: true }); // honeypot
  if (rateLimited(request, 'mxpass-feedback', 5)) return mxReply({ error: 'Too many messages. Please try again in a few minutes.' }, 429);

  const kind = KINDS[clean(body.kind, 20)] ? clean(body.kind, 20) : 'feedback';
  const message = clean(body.message, 5000);
  const name = clean(body.name, 120);
  const email = clean(body.email, 254);
  const version = clean(body.version, 20);
  const platform = clean(body.platform, 20);
  if (message.length < 3) return mxReply({ error: 'Please write a message.' }, 400);
  if (email && !isEmail(email)) return mxReply({ error: 'That email address does not look right.' }, 400);

  const about = [
    isVersion(version) ? `MXPass ${version}` : '',
    (MXPASS_PLATFORMS as readonly string[]).includes(platform) ? PLATFORM_NAMES[platform] : '',
  ].filter(Boolean).join(' · ');

  let saved = false;
  const db = serviceClient();
  if (db) {
    const { error } = await db.from('messages').insert({
      source: 'mxpass', name: name || 'MXPass user', email: email || '', company: about || null, subject: `MXPass · ${KINDS[kind]}`, message,
    });
    if (error) console.error('[mxpass] feedback db', error.message);
    else saved = true;
  }

  const to = (import.meta.env.MXPASS_FEEDBACK_TO as string) || 'hello@lordbismark.me';
  const mail = await sendTo({
    to,
    subject: `[MXPass ${KINDS[kind]}] ${name || 'MXPass user'}`,
    text: [
      `From: ${name || '(no name)'}${email ? ` <${email}>` : ' (no email given, so you cannot reply)'}`,
      `App: ${about || '(not shared)'}`,
      `Type: ${KINDS[kind]}`,
      '',
      message,
      '',
      `Dashboard: ${dashboardLink('/messages')}`,
    ].join('\n'),
    replyTo: email || to,
  });

  if (!saved && !mail.ok) return mxReply({ error: 'Could not send. Please email hello@lordbismark.me instead.' }, 502);
  return mxReply({ ok: true });
};

export const ALL: APIRoute = () => mxReply({ error: 'Method not allowed' }, 405);
