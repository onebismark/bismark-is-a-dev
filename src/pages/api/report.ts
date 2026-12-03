import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { json, sendMail, dashboardLink } from '../../lib/api';

export const prerender = false;

/**
 * Weekly email report (called every Monday by the "Weekly report" GitHub Action).
 * Protected by CRON_SECRET: Authorization: Bearer <CRON_SECRET>.
 */
export const POST: APIRoute = async ({ request, url }) => {
  const secret = import.meta.env.CRON_SECRET as string | undefined;
  const auth = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!secret || !auth || auth !== secret) return json({ error: 'Unauthorized' }, 401);
  const db = serviceClient();
  if (!db) return json({ error: 'Not configured' }, 503);

  const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const [{ data: views }, msgs, guests, subs, comments, posts] = await Promise.all([
    db.from('page_views').select('day,path,referrer,views').gte('day', day(13)),
    db.from('messages').select('id', { count: 'exact', head: true }).gte('created_at', since),
    db.from('guest_submissions').select('id', { count: 'exact', head: true }).gte('created_at', since),
    db.from('subscribers').select('id', { count: 'exact', head: true }).eq('status', 'confirmed').gte('confirmed_at', since),
    db.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    db.from('posts').select('title').eq('status', 'published').gte('published_at', since),
  ]);

  const rows = (views ?? []) as { day: string; path: string; referrer: string; views: number }[];
  const thisWeek = rows.filter((r) => r.day >= day(6));
  const lastWeek = rows.filter((r) => r.day < day(6));
  const sum = (rs: typeof rows) => rs.reduce((s, r) => s + r.views, 0);
  const top = (key: 'path' | 'referrer') => {
    const m = new Map<string, number>();
    for (const r of thisWeek) if (key === 'path' || r.referrer) m.set(r[key], (m.get(r[key]) ?? 0) + r.views);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
  };
  const now = sum(thisWeek), before = sum(lastWeek);
  const change = before ? `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}% vs last week` : 'first week of data';

  const lines = [
    `Your week on ${url.host}`,
    '',
    `Page views: ${now.toLocaleString()} (${change})`,
    '',
    'Top pages:',
    ...(top('path').map(([p, v]) => `  ${p}  ${v}`) || []),
    ...(top('path').length ? [] : ['  (none yet)']),
    '',
    'Top referrers:',
    ...(top('referrer').length ? top('referrer').map(([r, v]) => `  ${r}  ${v}`) : ['  (none)']),
    '',
    `New messages: ${msgs.count ?? 0}`,
    `New guest posts: ${guests.count ?? 0}`,
    `New newsletter subscribers: ${subs.count ?? 0}`,
    `Comments waiting for approval: ${comments.count ?? 0}`,
    `Posts published this week: ${(posts.data ?? []).length}${(posts.data ?? []).length ? ' (' + (posts.data ?? []).map((p: { title: string }) => p.title).join(', ') + ')' : ''}`,
    '',
    `Open the dashboard: ${dashboardLink()}`,
  ];
  const mail = await sendMail({ subject: `Weekly report: ${now.toLocaleString()} views ${change.startsWith('+') || change.startsWith('-') ? `(${change.split(' ')[0]})` : ''}`.trim(), text: lines.join('\n') });
  return json({ ok: mail.ok, views: now, change, emailed: mail.ok });
};
