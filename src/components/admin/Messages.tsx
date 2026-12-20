import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate } from './db';
import type { Nav } from './AdminApp';
import { ReplyBox } from './extras';
import { useSelection, BulkBar, SelectAll } from './Bulk';

interface Msg { id: string; source: string; name: string; email: string; company: string | null; subject: string | null; message: string; is_read: boolean; created_at: string; replied_at?: string | null }

export function Messages({ nav, focusId }: { nav: Nav; focusId?: string }) {
  const [list, setList] = useState<Msg[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(focusId ?? null);
  const [onlyUnread, setOnlyUnread] = useState(false);

  async function load() {
    let q = db()!.from('messages').select('*').order('created_at', { ascending: false }).limit(200);
    if (onlyUnread) q = q.eq('is_read', false);
    const { data } = await q;
    setList((data as Msg[]) ?? []);
    return data;
  }
  useEffect(() => {
    load().then(async () => {
      if (focusId) { await db()!.from('messages').update({ is_read: true }).eq('id', focusId); nav.refreshCounts(); }
    });
  }, [onlyUnread]);
  const selection = useSelection((list ?? []).map((m) => m.id));
  async function bulk(ids: string[], change: 'read' | 'unread' | 'delete') {
    if (change === 'delete') await db()!.from('messages').delete().in('id', ids);
    else await db()!.from('messages').update({ is_read: change === 'read' }).in('id', ids);
    await load(); nav.refreshCounts();
  }

  async function toggle(m: Msg) {
    const opening = openId !== m.id;
    setOpenId(opening ? m.id : null);
    if (opening && !m.is_read) {
      await db()!.from('messages').update({ is_read: true }).eq('id', m.id);
      setList((l) => l?.map((x) => (x.id === m.id ? { ...x, is_read: true } : x)) ?? l);
      nav.refreshCounts();
    }
  }
  async function markUnread(m: Msg) {
    await db()!.from('messages').update({ is_read: false }).eq('id', m.id);
    setList((l) => l?.map((x) => (x.id === m.id ? { ...x, is_read: false } : x)) ?? l);
    nav.refreshCounts();
  }
  async function remove(m: Msg) {
    if (!confirm(`Delete the message from ${m.name}?`)) return;
    await db()!.from('messages').delete().eq('id', m.id);
    setList((l) => l?.filter((x) => x.id !== m.id) ?? l);
    nav.refreshCounts();
  }

  return (
    <>
      <div class="adm-toolbar">
        <label class="adm-check"><input type="checkbox" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.currentTarget.checked)} /> Unread only</label>
        <span class="adm-muted adm-small">From /contact, /contact-company and the MXPass app</span>
      </div>
      {!!list?.length && <SelectAll selection={selection} />}
      <BulkBar selection={selection} actions={[
        { label: 'Mark read', run: (ids) => bulk(ids, 'read') },
        { label: 'Mark unread', run: (ids) => bulk(ids, 'unread') },
        { label: 'Delete', danger: true, confirm: 'Delete {n} messages?', run: (ids) => bulk(ids, 'delete') },
      ]} />
      {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? <div class="adm-card adm-empty"><p>No messages.</p></div> : (
        <ul class="adm-cards">
          {list.map((m) => (
            <li class={`adm-card adm-has-cb ${m.is_read ? '' : 'unread'} ${selection.has(m.id) ? 'sel' : ''}`}>
              <input type="checkbox" class="adm-card-cb adm-cb-abs" aria-label={`Select message from ${m.name}`} checked={selection.has(m.id)} onChange={() => selection.toggle(m.id)} />
              <button class="adm-row" aria-expanded={openId === m.id} onClick={() => toggle(m)}>
                <span class="adm-card-head">
                  <span>
                    <strong class="adm-title">{!m.is_read && <span class="adm-dot" aria-label="unread" />}{m.name}{m.company && m.company !== m.name ? ` · ${m.company}` : ''}</strong>
                    <span class="adm-muted adm-small">{m.subject || (m.source === 'contact-company' ? 'Studio inquiry' : 'General')} · {fmtDate(m.created_at)}</span>
                  </span>
                  <span class="adm-pill">{m.source === 'contact-company' ? 'studio' : m.source === 'mxpass' ? 'mxpass' : 'contact'}</span>
                </span>
                {openId !== m.id && <span class="adm-muted adm-clip">{m.message}</span>}
              </button>
              {openId === m.id && (
                <div class="adm-msg-body">
                  <p class="adm-pre">{m.message}</p>
                  {m.email ? <ReplyBox kind="message" id={m.id} to={m.email} defaultSubject={`Re: ${m.subject || 'your message'}`} repliedAt={m.replied_at}
                    onSent={() => setList((l) => l?.map((x) => (x.id === m.id ? { ...x, replied_at: new Date().toISOString() } : x)) ?? l)} /> : <p class="adm-muted adm-small">No email address was given, so this one can't be answered.</p>}
                  <div class="adm-actions">
                    {m.email && <a class="adm-btn" href={`mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'your message'))}`}>Open in my email app</a>}
                    <button class="adm-btn" onClick={() => markUnread(m)}>Mark unread</button>
                    <button class="adm-btn danger" onClick={() => remove(m)}>Delete</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
