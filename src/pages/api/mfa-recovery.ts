import type { APIRoute } from 'astro';
import { json, rateLimited } from '../../lib/api';
import { bearer } from '../../lib/admin-auth';
import { adminFromToken, recordEvent, newCodes, hashCode } from '../../lib/security';

export const prerender = false;

/**
 * 2FA backup codes.
 *  - status:   how many unused codes are left
 *  - generate: replace all codes with 10 new ones (needs a full 2FA sign-in); shown once
 *  - use:      after the password step, a code removes the lost authenticator so you can get in and set up 2FA again
 */
export const POST: APIRoute = async ({ request }) => {
  const body = (await request.json().catch(() => ({}))) as { action?: string; code?: string };
  if (body.action === 'use' && rateLimited(request, 'mfa-recovery', 8)) return json({ error: 'Too many attempts. Wait 10 minutes and try again.' }, 429);
  const who = await adminFromToken(bearer(request));
  if (!who) return json({ error: 'Unauthorized' }, 401);
  const { db, user, claims } = who;

  if (body.action === 'status') {
    const { count, error } = await db.from('mfa_recovery_codes').select('id', { count: 'exact', head: true }).eq('user_id', user.id).is('used_at', null);
    if (error) return json({ error: error.message }, 500);
    return json({ remaining: count ?? 0 });
  }

  if (body.action === 'generate') {
    if (claims.aal !== 'aal2') return json({ error: 'Turn on two-factor login (and sign in with it) first.' }, 403);
    const codes = newCodes(10);
    await db.from('mfa_recovery_codes').delete().eq('user_id', user.id);
    const { error } = await db.from('mfa_recovery_codes').insert(codes.map((c) => ({ user_id: user.id, code_hash: hashCode(user.id, c) })));
    if (error) return json({ error: error.message }, 500);
    await recordEvent(db, user, 'backup_codes_created', request);
    return json({ codes });
  }

  if (body.action === 'use') {
    const code = String(body.code ?? '');
    if (code.replace(/[^a-z0-9]/gi, '').length !== 10) return json({ error: 'Backup codes look like ABCDE-23456.' }, 400);
    const { data: row } = await db.from('mfa_recovery_codes').select('id').eq('user_id', user.id).eq('code_hash', hashCode(user.id, code)).is('used_at', null).maybeSingle();
    if (!row) return json({ error: "That backup code isn't valid or was already used." }, 400);
    const { data: used } = await db.from('mfa_recovery_codes').update({ used_at: new Date().toISOString() }).eq('id', row.id).is('used_at', null).select('id');
    if (!used?.length) return json({ error: 'That backup code was already used.' }, 400);
    // Remove the lost authenticator(s); the account falls back to password-only until 2FA is set up again.
    const { data: factors, error: lf } = await db.auth.admin.mfa.listFactors({ userId: user.id });
    if (lf) return json({ error: lf.message }, 500);
    try {
      for (const f of factors?.factors ?? []) {
        const { error } = await db.auth.admin.mfa.deleteFactor({ id: f.id, userId: user.id });
        if (error) throw error;
      }
    } catch (e) {
      // Put the code back so it isn't wasted, and say what happened.
      await db.from('mfa_recovery_codes').update({ used_at: null }).eq('id', row.id);
      return json({ error: `Couldn't remove the old authenticator: ${(e as Error).message}` }, 500);
    }
    await recordEvent(db, user, 'recovery_code_used', request);
    return json({ ok: true });
  }

  return json({ error: 'Unknown action' }, 400);
};
