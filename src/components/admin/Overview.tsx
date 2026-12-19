import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate } from './db';
import type { Nav } from './AdminApp';
import { siteUrl } from './hosts';

interface Stats { published: number; drafts: number; projects: number; pending: number; unread: number }

interface Activity { at: string; icon: string; text: string; go: () => void }
const SETTINGS_NAMES: Record<string, string> = { site: 'Site & navigation', home: 'Homepage', theme: 'Colours', tools: 'Tools page', blog: 'Blog page text', projects_page: 'Projects page text', emails: 'Auto-replies', notfound: '404 page', photography: 'Photography page text', birthday: 'Birthday site', cv: 'CV', til: 'Learning log', links: 'Links page', share: 'Share previews' };

/** Everything that happened recently, newest first: edits, new messages, comments, sign-ups. */
function ActivityFeed({ nav }: { nav: Nav }) {
  const [items, setItems] = useState<Activity[] | null>(null);
  useEffect(() => {
    const c = db()!;
    Promise.all([
      c.from('revisions').select('entity,entity_key,action,created_at,title:data->>title,status:data->>status').order('id', { ascending: false }).limit(15),
      c.from('messages').select('id,name,created_at').order('created_at', { ascending: false }).limit(6),
      c.from('comments').select('name,post_slug,created_at,is_author').order('created_at', { ascending: false }).limit(6),
      c.from('guest_submissions').select('title,full_name,created_at').order('created_at', { ascending: false }).limit(4),
      c.from('subscribers').select('email,created_at,status').order('created_at', { ascending: false }).limit(4),
    ]).then(([rev, msgs, comments, guest, subs]) => {
      const list: Activity[] = [];
      for (const r of (rev.data ?? []) as any[]) {
        const verb = r.action === 'DELETE' ? 'Deleted' : r.action === 'INSERT' ? 'Created' : 'Edited';
        if (r.entity === 'posts') list.push({ at: r.created_at, icon: '✎', text: `${r.action === 'UPDATE' && r.status === 'published' ? 'Updated' : verb} post “${r.title ?? 'untitled'}”${r.status === 'draft' ? ' (draft)' : ''}`, go: () => nav.go('posts', r.action === 'DELETE' ? undefined : { editId: r.entity_key }) });
        else if (r.entity === 'pages') list.push({ at: r.created_at, icon: '▤', text: `${verb} page /${r.entity_key}`, go: () => nav.go('pages', r.action === 'DELETE' ? undefined : { editId: r.entity_key }) });
        else list.push({ at: r.created_at, icon: '⚙', text: `${verb === 'Deleted' ? 'Reset' : 'Changed'} ${SETTINGS_NAMES[r.entity_key] ?? r.entity_key}`, go: () => nav.go((r.entity_key === 'projects_page' ? 'projects' : r.entity_key === 'notfound' ? 'pages' : r.entity_key === 'blog' ? 'posts' : r.entity_key === 'emails' ? 'emails' : ['site', 'home', 'theme', 'tools', 'photography', 'birthday', 'cv', 'til', 'links', 'share'].includes(r.entity_key) ? r.entity_key : 'overview') as any) });
      }
      for (const m of (msgs.data ?? []) as any[]) list.push({ at: m.created_at, icon: '✉', text: `New message from ${m.name}`, go: () => nav.go('messages', { editId: m.id }) });
      for (const cm of (comments.data ?? []) as any[]) if (!cm.is_author) list.push({ at: cm.created_at, icon: '💬', text: `${cm.name} commented on /blog/${cm.post_slug}`, go: () => nav.go('comments') });
      for (const g of (guest.data ?? []) as any[]) list.push({ at: g.created_at, icon: '✍', text: `${g.full_name} sent a guest post: “${g.title}”`, go: () => nav.go('guest') });
      for (const s of (subs.data ?? []) as any[]) list.push({ at: s.created_at, icon: '＋', text: `${s.email} subscribed${s.status === 'pending' ? ' (awaiting confirmation)' : ''}`, go: () => nav.go('subscribers') });
      setItems(list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20));
    });
  }, []);
  return (
    <section class="adm-card">
      <h2>Recent activity</h2>
      {items === null ? <p class="adm-muted">Loading…</p> : items.length === 0 ? <p class="adm-muted">Nothing yet.</p> : (
        <ul class="adm-feed">
          {items.map((a) => (
            <li><button class="adm-row" onClick={a.go}><span class="adm-feed-ic" aria-hidden="true">{a.icon}</span><span>{a.text}<span class="adm-muted adm-small"> · {fmtDate(a.at)}</span></span></button></li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Overview({ nav }: { nav: Nav }) {
  const [s, setS] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<{ guest: any[]; messages: any[] }>({ guest: [], messages: [] });

  useEffect(() => {
    const c = db()!;
    const count = (q: any) => q.then((r: any) => r.count ?? 0);
    Promise.all([
      count(c.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published')),
      count(c.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'draft')),
      count(c.from('projects').select('id', { count: 'exact', head: true })),
      count(c.from('guest_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
      count(c.from('messages').select('id', { count: 'exact', head: true }).eq('is_read', false)),
      c.from('guest_submissions').select('id,title,full_name,created_at').eq('status', 'pending').order('created_at', { ascending: false }).limit(5),
      c.from('messages').select('id,name,subject,created_at,is_read').order('created_at', { ascending: false }).limit(5),
    ]).then(([published, drafts, projects, pending, unread, g, m]) => {
      setS({ published, drafts, projects, pending, unread });
      setRecent({ guest: (g as any).data ?? [], messages: (m as any).data ?? [] });
    });
  }, []);

  const tiles: [string, number | undefined, Parameters<Nav['go']>[0]][] = [
    ['Published posts', s?.published, 'posts'],
    ['Drafts', s?.drafts, 'posts'],
    ['Projects', s?.projects, 'projects'],
    ['Guest posts to review', s?.pending, 'guest'],
    ['Unread messages', s?.unread, 'messages'],
  ];

  return (
    <>
      <div class="adm-tiles">
        {tiles.map(([label, n, to]) => (
          <button class="adm-tile" onClick={() => nav.go(to)}>
            <span class="adm-tile-n">{n ?? '…'}</span>
            <span class="adm-tile-l">{label}</span>
          </button>
        ))}
      </div>
      <div class="adm-cols">
        <section class="adm-card">
          <h2>Waiting for review</h2>
          {recent.guest.length === 0 ? <p class="adm-muted">Nothing waiting. 🎉</p> : (
            <ul class="adm-list">
              {recent.guest.map((g) => (
                <li><button class="adm-row" onClick={() => nav.go('guest')}><strong>{g.title}</strong><span class="adm-muted adm-small">{g.full_name} · {fmtDate(g.created_at)}</span></button></li>
              ))}
            </ul>
          )}
        </section>
        <section class="adm-card">
          <h2>Latest messages</h2>
          {recent.messages.length === 0 ? <p class="adm-muted">No messages yet.</p> : (
            <ul class="adm-list">
              {recent.messages.map((m) => (
                <li><button class="adm-row" onClick={() => nav.go('messages')}><strong>{!m.is_read && <span class="adm-dot" aria-label="unread" />}{m.name}</strong><span class="adm-muted adm-small">{m.subject || 'General'} · {fmtDate(m.created_at)}</span></button></li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div class="adm-overview-feed"><ActivityFeed nav={nav} /></div>
      <div class="adm-actions">
        <button class="adm-btn primary" onClick={() => nav.go('posts', { editPostId: 'new' })}>Write a new post</button>
        <a class="adm-btn" href={siteUrl("/blog")} target="_blank" rel="noopener">Open the blog ↗</a>
      </div>
    </>
  );
}
