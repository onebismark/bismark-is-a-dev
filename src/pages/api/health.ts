import type { APIRoute } from 'astro';
import { publicClient, serviceClient } from '../../lib/supabase';
import { json } from '../../lib/api';
import { isAdminToken, bearer } from '../../lib/admin-auth';

export const prerender = false;

/**
 * Setup check: open /api/health to see whether the backend is wired up.
 * Anyone gets a plain "ok"; the details (which settings are set, error messages) only with a dashboard
 * sign-in token (Authorization: Bearer …), so the public can't learn how the site is set up.
 */
export const GET: APIRoute = async ({ request }) => {
  if (!(await isAdminToken(bearer(request)))) return json({ ok: true });
  const env = {
    PUBLIC_SUPABASE_URL: Boolean(import.meta.env.PUBLIC_SUPABASE_URL),
    PUBLIC_SUPABASE_ANON_KEY: Boolean(import.meta.env.PUBLIC_SUPABASE_ANON_KEY),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(import.meta.env.SUPABASE_SERVICE_ROLE_KEY),
    RESEND_API_KEY: Boolean(import.meta.env.RESEND_API_KEY),
  };

  const check = async (fn: () => PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    try {
      const { count, error } = await fn();
      return error ? { ok: false, error: error.message } : { ok: true, count };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  };

  const pub = publicClient();
  const svc = serviceClient();
  const publicRead = pub
    ? await check(() => pub.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published'))
    : { ok: false, error: 'PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_ANON_KEY missing in this deployment' };
  const projectsRead = pub
    ? await check(() => pub.from('projects').select('id', { count: 'exact', head: true }))
    : { ok: false, error: 'not configured' };
  const serverWrite = svc
    ? await check(() => svc.from('messages').select('id', { count: 'exact', head: true }))
    : { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing in this deployment' };

  return json({
    env,
    blog_can_read_published_posts: publicRead,
    projects_readable: projectsRead,
    forms_can_save: { ok: serverWrite.ok, error: 'error' in serverWrite ? serverWrite.error : undefined },
    tip: !env.PUBLIC_SUPABASE_URL
      ? 'Add the env vars in Vercel for BOTH Production and Preview, then redeploy.'
      : !publicRead.ok
        ? 'Re-run supabase/schema.sql in the Supabase SQL Editor (it adds the missing table grants).'
        : 'Backend looks good. New posts can take up to a minute (and one refresh) to appear on /blog.',
  });
};
