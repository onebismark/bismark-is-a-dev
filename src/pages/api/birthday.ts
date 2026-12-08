// The birthday website's backend: lordbismark.me/api/birthday
//
//   GET   → the site's text, photos, song and approved wishes (edited at ctrl.lordbismark.me/birthday)
//   POST  → leave a wish (saved as "pending" until you approve it in the dashboard)
//
// The birthday site lives on another address, so this answers any origin (CORS). If a secret word is
// set, nothing but { locked: true } comes back until the right word is sent in the X-Birthday-Pass header.
import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { clean, readBody, rateLimited, sendMail, dashboardLink } from '../../lib/api';
import { merge } from '../../lib/content-merge';
import { birthdayDefaults, daysSinceBirthday, type BirthdayContent } from '../../content/birthday';

export const prerender = false;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Birthday-Pass',
  'Access-Control-Max-Age': '86400',
};

const reply = (body: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache, 'X-Robots-Tag': 'noindex', ...CORS } });

// Without a secret word the answer is the same for everyone, so Vercel's edge keeps a copy: visitors get it
// in milliseconds, and it refreshes in the background (dashboard edits show within about 15 seconds).
// With a secret word on, nothing is cached.
const PUBLIC_CACHE = 'public, max-age=0, s-maxage=15, stale-while-revalidate=3600';

const norm = (s: string) => s.trim().toLowerCase().normalize('NFKC');

async function load(): Promise<BirthdayContent | null> {
  const db = serviceClient();
  if (!db) return null;
  const { data, error } = await db.from('settings').select('value').eq('key', 'birthday').maybeSingle();
  if (error) { console.error('[birthday] settings', error.message); return null; }
  return merge(birthdayDefaults, data?.value ?? {}) as BirthdayContent;
}

/** null = allowed; otherwise the response to send back. */
function checkPass(request: Request, c: BirthdayContent): Response | null {
  const word = norm(c.passcode?.word ?? '');
  if (!c.passcode?.enabled || !word) return null;
  const given = request.headers.get('x-birthday-pass');
  if (!given) return reply({ locked: true });
  if (norm(given) === word) return null;
  if (rateLimited(request, 'birthday-pass', 15)) return reply({ locked: true, error: 'Too many tries. Wait a few minutes and try again.' }, 429);
  return reply({ locked: true, wrong: true }, 401);
}

const wishesOpen = (c: BirthdayContent) => daysSinceBirthday(c) < Math.max(1, parseInt(c.wishes.revealForDays, 10) || 30);

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: CORS });

export const GET: APIRoute = async ({ request }) => {
  const c = await load();
  if (!c) return reply({ error: 'The birthday settings are not available right now.' }, 503);
  const blocked = checkPass(request, c);
  if (blocked) return blocked;

  const open = wishesOpen(c);
  let list: { name: string; message: string; created_at: string }[] = [];
  if (c.wishes.enabled && open) {
    const { data, error } = await serviceClient()!.from('birthday_wishes').select('name,message,created_at')
      .eq('status', 'approved').order('created_at', { ascending: false }).limit(300);
    if (error) console.error('[birthday] wishes', error.message);
    list = data ?? [];
  }

  // Never send the secret word (or anything only the dashboard needs).
  const { passcode: _p, ...content } = c;
  const { notify: _n, ...wishes } = c.wishes;
  const locked = Boolean(c.passcode.enabled && norm(c.passcode.word));
  return reply({ content: { ...content, wishes, locked }, wishes: { open, list } }, 200, locked ? 'private, no-store' : PUBLIC_CACHE);
};

export const POST: APIRoute = async ({ request }) => {
  const c = await load();
  if (!c) return reply({ error: 'Wishes are not available right now.' }, 503);
  const blocked = checkPass(request, c);
  if (blocked) return blocked;
  if (!c.wishes.enabled) return reply({ error: 'Wishes are closed.' }, 403);

  const body = await readBody(request);
  if (clean(body.website)) return reply({ ok: true }); // honeypot: bots fill this hidden field
  if (rateLimited(request, 'birthday-wish', 3)) return reply({ error: 'You’ve sent a few wishes already. Try again in a few minutes.' }, 429);

  const name = clean(body.name, 40);
  const message = clean(body.message, 280);
  if (!name || !message) return reply({ error: 'Please add your name and a wish.' }, 400);

  const { error } = await serviceClient()!.from('birthday_wishes').insert({ name, message });
  if (error) {
    console.error('[birthday] save wish', error.message);
    return reply({ error: 'That didn’t send. Please try again in a moment.' }, 500);
  }

  if (c.wishes.notify) {
    await sendMail({
      subject: `New birthday wish from ${name}`,
      text: `${name} left a birthday wish:\n\n${message}\n\nApprove it to show it on the birthday site: ${dashboardLink('/birthday')}`,
    });
  }
  return reply({ ok: true, open: wishesOpen(c) });
};
