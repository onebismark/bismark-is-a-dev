import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Browser Supabase client with a persisted login session (dashboards only). */
export function db(): SupabaseClient | null {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lb-admin-auth' } });
  return client;
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'post';

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** Turn database errors into something actionable. */
export function friendlyError(message: string | undefined): string {
  const m = message || 'Something went wrong.';
  if (/schema cache|does not exist|Could not find the table/i.test(m)) {
    return "Your database is missing the latest tables. In Supabase, open SQL Editor, paste the newest supabase/schema.sql from GitHub and click Run, then try again. (Your existing data is kept.)";
  }
  if (/row-level security|permission denied|not allowed/i.test(m)) {
    return "Your account isn't allowed to change this. Make sure it's listed in the admins table (see SETUP.md).";
  }
  return m;
}
