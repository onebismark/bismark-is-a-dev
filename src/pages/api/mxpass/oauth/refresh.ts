// MXPass swaps a refresh token for a new access token. POST { provider, refresh_token }. Nothing is kept.
import type { APIRoute } from 'astro';
import { readBody, rateLimited } from '../../../../lib/api';
import { conf, isProvider, refresh } from '../../../../lib/mxpass-oauth';
import { MX_CORS, mxReply } from '../../../../lib/mxpass';

export const prerender = false;
export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: MX_CORS });

export const POST: APIRoute = async ({ request }) => {
  const body = await readBody(request);
  const p = body.provider;
  const rt = String(body.refresh_token || '');
  if (!isProvider(p) || rt.length < 10 || rt.length > 4096) return mxReply({ error: 'Bad request' }, 400);
  if (!conf(p)) return mxReply({ error: 'This cloud service is not set up yet.', code: 'setup' }, 404);
  if (rateLimited(request, 'mxpass-oauth-refresh', 120, 10 * 60_000)) return mxReply({ error: 'Too many requests' }, 429);
  try {
    return mxReply(await refresh(p, rt));
  } catch (e) {
    const err = e as Error & { status?: number; code?: string };
    // invalid_grant = the person removed access or the token expired: MXPass asks them to reconnect.
    const auth = err.code === 'invalid_grant' || err.status === 400 || err.status === 401;
    return mxReply({ error: auth ? 'Sign-in expired. Reconnect this account.' : `Could not refresh sign-in: ${err.message}`, code: auth ? 'auth' : 'error' }, auth ? 401 : 502);
  }
};
