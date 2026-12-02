import { useEffect, useRef, useState } from 'preact/hooks';
import { db, fmtDate } from './db';
import type { Nav, Section } from './AdminApp';

interface Note { section: Section; title: string; detail: string; at: string; id?: string }

/** Notifications: unread messages, comments and guest posts waiting for you. */
export function Bell({ counts, nav }: { counts: { pending: number; unread: number; comments: number }; nav: Nav }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const total = counts.pending + counts.unread + counts.comments;

  useEffect(() => {
    if (!open) return;
    setNotes(null);
    const c = db()!;
    Promise.all([
      c.from('messages').select('id,name,subject,created_at').eq('is_read', false).order('created_at', { ascending: false }).limit(5),
      c.from('comments').select('id,name,body,created_at').eq('status', 'pending').order('created_at', { ascending: false }).limit(5),
      c.from('guest_submissions').select('id,title,full_name,created_at').eq('status', 'pending').order('created_at', { ascending: false }).limit(5),
    ]).then(([m, cm, g]) => {
      const list: Note[] = [
        ...(m.data ?? []).map((x: any) => ({ section: 'messages' as const, id: x.id, title: `Message from ${x.name}`, detail: x.subject || 'General', at: x.created_at })),
        ...(cm.data ?? []).map((x: any) => ({ section: 'comments' as const, title: `Comment from ${x.name}`, detail: String(x.body).slice(0, 80), at: x.created_at })),
        ...(g.data ?? []).map((x: any) => ({ section: 'guest' as const, title: `Guest post: ${x.title}`, detail: x.full_name, at: x.created_at })),
      ].sort((a, b) => b.at.localeCompare(a.at));
      setNotes(list);
    });
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div class="adm-bell" ref={box}>
      <button class="icon-btn" aria-label={total ? `${total} notifications` : 'Notifications'} aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        {total > 0 && <span class="adm-bell-n">{total > 99 ? '99+' : total}</span>}
      </button>
      {open && (
        <div class="adm-bell-pop" role="dialog" aria-label="Notifications">
          <div class="adm-bell-sum">
            <button onClick={() => { nav.go('messages'); setOpen(false); }}><strong>{counts.unread}</strong> unread messages</button>
            <button onClick={() => { nav.go('comments'); setOpen(false); }}><strong>{counts.comments}</strong> comments to approve</button>
            <button onClick={() => { nav.go('guest'); setOpen(false); }}><strong>{counts.pending}</strong> guest posts to review</button>
          </div>
          {notes === null ? <p class="adm-muted adm-small">Loading…</p> : notes.length === 0 ? <p class="adm-muted adm-small">You're all caught up. 🎉</p> : (
            <ul>
              {notes.slice(0, 8).map((n) => (
                <li><button onClick={() => { nav.go(n.section, n.id ? { editId: n.id } : undefined); setOpen(false); }}>
                  <strong>{n.title}</strong><span class="adm-muted adm-small">{n.detail} · {fmtDate(n.at)}</span>
                </button></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
