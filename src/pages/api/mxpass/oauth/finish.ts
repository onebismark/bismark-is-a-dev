// MXPass collects the sign-in. POST { state, verifier } → { pending: true } until the person has signed in,
// then { access_token, refresh_token, expires_in } once. The code is deleted as it's collected.
import type { APIRoute } from 'astro';
import { serviceClient } from '../../../../lib/supabase';
import { readBody, rateLimited } from '../../../../lib/api';
import { exchange, sha256hex, stateProvider, validVerifier, conf, PICK_PREFIX } from '../../../../lib/mxpass-oauth';
import { MX_CORS, mxReply } from '../../../../lib/mxpass';

export const prerender = false;
export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: MX_CORS });

export const POST: APIRoute = async ({ request }) => {
  const body = await readBody(request);
  const state = String(body.state || '');
  const verifier = String(body.verifier || '');
  const p = stateProvider(state);
  if (!p || !validVerifier(verifier)) return mxReply({ error: 'Bad request' }, 400);
  if (!conf(p)) return mxReply({ error: 'This cloud service is not set up yet.', code: 'setup' }, 404);
  if (rateLimited(request, 'mxpass-oauth-finish', 400, 10 * 60_000)) return mxReply({ error: 'Too many requests' }, 429);
  const db = serviceClient();
  if (!db) return mxReply({ error: 'Server not configured' }, 503);
  const hash = await sha256hex(state);
  const { data, error } = await db.from('mxpass_oauth').delete().eq('state_hash', hash).select('provider,code,error,created_at').maybeSingle();
  if (error) return mxReply({ error: 'Server error' }, 500);
  if (!data) return mxReply({ pending: true }, 202);
  if (Date.now() - Date.parse(data.created_at) > 10 * 60_000) return mxReply({ error: 'Sign-in took too long. Please try again.', code: 'expired' }, 410);
  if (!data.code) return mxReply({ error: data.error || 'Sign-in was cancelled.', code: 'cancelled' }, 400);
  if (data.code.startsWith(PICK_PREFIX)) return mxReply({ error: 'Bad request' }, 400);
  try {
    const t = await exchange(p, data.code, verifier);
    return mxReply(t);
  } catch (e) {
    console.error('[mxpass-oauth] exchange', p, (e as Error).message);
    return mxReply({ error: `Sign-in failed: ${(e as Error).message}`, code: 'exchange' }, 502);
  }
};
