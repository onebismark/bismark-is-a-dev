import { createClient } from '@supabase/supabase-js';

/**
 * Is this access token a signed-in admin? Asks the database's own is_admin()
 * rule with the user's token, so two-factor requirements apply here too.
 */
export async function isAdminToken(token: string | null | undefined): Promise<boolean> {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return false;
  try {
    const db = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
      ...(typeof globalThis.WebSocket === 'undefined' ? { realtime: { transport: (await import('ws')).default as unknown as typeof WebSocket } } : {}),
    });
    const { data, error } = await db.rpc('is_admin');
    return !error && data === true;
  } catch {
    return false;
  }
}

export const bearer = (request: Request) => request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || null;
