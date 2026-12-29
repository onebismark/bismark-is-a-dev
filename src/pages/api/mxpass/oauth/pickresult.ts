// MXPass collects what was chosen in the picker: POST { state } → 202 { pending } until then, then once
// { files: [{ id, name }] } or { cancelled: true }. The row is deleted as it's collected.
import type { APIRoute } from 'astro';
import { serviceClient } from '../../../../lib/supabase';
import { readBody, rateLimited } from '../../../../lib/api';
import { PICK_PREFIX, sha256hex, stateProvider } from '../../../../lib/mxpass-oauth';
import { MX_CORS, mxReply } from '../../../../lib/mxpass';

export const prerender = false;
export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: MX_CORS });

export const POST: APIRoute = async ({ request }) => {
  const body = await readBody(request);
  const state = String(body.state || '');
  if (stateProvider(state) !== 'gdrive') return mxReply({ error: 'Bad request' }, 400);
  if (rateLimited(request, 'mxpass-pickresult', 400, 10 * 60_000)) return mxReply({ error: 'Too many requests' }, 429);
  const db = serviceClient();
  if (!db) return mxReply({ error: 'Server not configured' }, 503);
  const hash = await sha256hex(state);
  const { data: peek } = await db.from('mxpass_oauth').select('code,error').eq('state_hash', hash).maybeSingle();
  if (!peek) return mxReply({ pending: true }, 202);
  // Only picker rows are handed out here (never a sign-in code).
  if (peek.code && !peek.code.startsWith(PICK_PREFIX)) return mxReply({ error: 'Bad request' }, 400);
  await db.from('mxpass_oauth').delete().eq('state_hash', hash);
  if (!peek.code) return mxReply({ cancelled: true });
  try {
    return mxReply({ files: JSON.parse(peek.code.slice(PICK_PREFIX.length)) });
  } catch {
    return mxReply({ error: 'Server error' }, 500);
  }
};
