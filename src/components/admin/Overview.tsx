import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate } from './db';
import type { Nav } from './AdminApp';

interface Stats { published: number; drafts: number; projects: number; pending: number; unread: number }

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
      <div class="adm-actions">
        <button class="adm-btn primary" onClick={() => nav.go('posts', { editPostId: 'new' })}>Write a new post</button>
        <a class="adm-btn" href="/blog" target="_blank" rel="noopener">Open the blog ↗</a>
      </div>
    </>
  );
}
