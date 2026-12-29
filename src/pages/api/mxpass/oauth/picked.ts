// The picker page reports which vault(s) the person chose: POST { state, files: [{ id, name }] } or
// { state, cancelled: true }. Parked (at most 10 minutes) until MXPass collects it from /pickresult.
import type { APIRoute } from 'astro';
import { serviceClient } from '../../../../lib/supabase';
import { readBody, rateLimited } from '../../../../lib/api';
import { PICK_PREFIX, sha256hex, stateProvider } from '../../../../lib/mxpass-oauth';
import { mxReply } from '../../../../lib/mxpass';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const body = await readBody(request);
  const state = String(body.state || '');
  if (stateProvider(state) !== 'gdrive') return mxReply({ error: 'Bad request' }, 400);
  if (rateLimited(request, 'mxpass-picked', 60, 10 * 60_000)) return mxReply({ error: 'Too many requests' }, 429);
  const raw = Array.isArray(body.files) ? (body.files as unknown[]) : [];
  const files = raw.slice(0, 20).map((f) => f as { id?: unknown; name?: unknown })
    .filter((f) => typeof f.id === 'string' && /^[A-Za-z0-9_-]{10,200}$/.test(f.id) && typeof f.name === 'string')
    .map((f) => ({ id: f.id as string, name: String(f.name).slice(0, 300) }));
  if (!body.cancelled && !files.length) return mxReply({ error: 'Nothing chosen' }, 400);
  const db = serviceClient();
  if (!db) return mxReply({ error: 'Server not configured' }, 503);
  await db.from('mxpass_oauth').delete().lt('created_at', new Date(Date.now() - 10 * 60_000).toISOString());
  const { error } = await db.from('mxpass_oauth').upsert({
    state_hash: await sha256hex(state), provider: 'gdrive',
    code: body.cancelled ? null : PICK_PREFIX + JSON.stringify(files), error: body.cancelled ? 'cancelled' : null,
  });
  if (error) return mxReply({ error: 'Server error' }, 500);
  return mxReply({ ok: true });
};
