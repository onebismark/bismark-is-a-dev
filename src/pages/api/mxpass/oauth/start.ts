// MXPass asks for the provider's sign-in address. GET ?state=gdrive.<random>&challenge=<PKCE S256>
import type { APIRoute } from 'astro';
import { authUrl, conf, stateProvider, validChallenge } from '../../../../lib/mxpass-oauth';
import { MX_CORS, mxReply } from '../../../../lib/mxpass';
import { rateLimited } from '../../../../lib/api';

export const prerender = false;
export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: MX_CORS });
export const GET: APIRoute = ({ url, request }) => {
  const state = url.searchParams.get('state') || '';
  const challenge = url.searchParams.get('challenge') || '';
  const p = stateProvider(state);
  if (!p || !validChallenge(challenge)) return mxReply({ error: 'Bad request' }, 400);
  if (!conf(p)) return mxReply({ error: 'This cloud service is not set up yet.', code: 'setup' }, 404);
  if (rateLimited(request, 'mxpass-oauth-start', 30, 10 * 60_000)) return mxReply({ error: 'Too many sign-in attempts. Try again in a few minutes.' }, 429);
  return mxReply({ url: authUrl(p, state, challenge) });
};
