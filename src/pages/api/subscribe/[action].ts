import type { APIRoute } from 'astro';
import { serviceClient } from '../../../lib/supabase';

export const prerender = false;

const page = (title: string, text: string) =>
  new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#09090e;color:#edeae2;font:16px/1.6 system-ui,sans-serif;padding:1.5rem}main{max-width:460px;text-align:center}h1{font-size:1.6rem;margin:0 0 .6rem}a{display:inline-block;margin-top:1.2rem;color:#09090e;background:#cfaa5a;padding:.7rem 1.2rem;border-radius:999px;text-decoration:none;font-weight:600}</style>
</head><body><main><h1>${title}</h1><p>${text}</p><a href="/">Back to the site</a></main></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

/** /api/subscribe/confirm?token=… and /api/subscribe/unsubscribe?token=… */
export const GET: APIRoute = async ({ params, url }) => {
  const token = url.searchParams.get('token') || '';
  const db = serviceClient();
  if (!db || !/^[0-9a-f-]{36}$/i.test(token)) return page('Link not valid', 'This link is incomplete or has expired.');
  if (params.action === 'confirm') {
    const { data } = await db.from('subscribers').update({ status: 'confirmed', confirmed_at: new Date().toISOString() }).eq('token', token).select('id').maybeSingle();
    return data ? page("You're subscribed 🎉", "Thanks for confirming. You'll get an email when a new post is published.") : page('Link not valid', 'This confirmation link is invalid.');
  }
  if (params.action === 'unsubscribe') {
    await db.from('subscribers').update({ status: 'unsubscribed' }).eq('token', token);
    return page("You're unsubscribed", "You won't get any more emails. Sorry to see you go!");
  }
  return page('Not found', 'Unknown action.');
};

// One-click unsubscribe from email clients (List-Unsubscribe-Post)
export const POST: APIRoute = async ({ params, url }) => {
  const token = url.searchParams.get('token') || '';
  const db = serviceClient();
  if (db && params.action === 'unsubscribe' && /^[0-9a-f-]{36}$/i.test(token)) await db.from('subscribers').update({ status: 'unsubscribed' }).eq('token', token);
  return new Response(null, { status: 204 });
};
