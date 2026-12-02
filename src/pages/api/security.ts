import type { APIRoute } from 'astro';
import { json, rateLimited } from '../../lib/api';
import { bearer } from '../../lib/admin-auth';
import { adminFromToken, recordEvent, CLIENT_EVENTS, type SecurityEvent } from '../../lib/security';

export const prerender = false;

/** The dashboard reports sign-ins and account changes here: they're logged and, when it matters, emailed to you. */
export const POST: APIRoute = async ({ request }) => {
  if (rateLimited(request, 'security', 30)) return json({ error: 'Too many requests' }, 429);
  const who = await adminFromToken(bearer(request));
  if (!who) return json({ error: 'Unauthorized' }, 401);
  const body = (await request.json().catch(() => ({}))) as { event?: string };
  const event = body.event as SecurityEvent;
  if (!CLIENT_EVENTS.includes(event)) return json({ error: 'Unknown event' }, 400);
  const sessionId = typeof who.claims.session_id === 'string' ? who.claims.session_id : undefined;
  const result = await recordEvent(who.db, who.user, event, request, event === 'sign_in' ? sessionId : undefined);
  return json({ ok: true, ...result });
};
