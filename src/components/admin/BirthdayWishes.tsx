import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import type { Nav } from './AdminApp';
import { useSelection, BulkBar, SelectAll } from './Bulk';
import { BIRTHDAY_URL } from '../../content/birthday';

interface Wish { id: string; name: string; message: string; status: 'pending' | 'approved' | 'hidden'; created_at: string }
type Filter = 'pending' | 'approved' | 'hidden' | 'all';

/** Wishes left on the birthday website. Only approved ones are shown there (from the birthday on). */
export function BirthdayWishes({ nav }: { nav: Nav }) {
  const [filter, setFilter] = useState<Filter>('pending');
  const [list, setList] = useState<Wish[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function load() {
    let q = db()!.from('birthday_wishes').select('*').order('created_at', { ascending: false }).limit(500);
    if (filter !== 'all') q = q.eq('status', filter);
    const { data, error } = await q;
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
    setList((data as Wish[]) ?? []);
  }
  useEffect(() => { setList(null); load(); }, [filter]);

  async function setStatus(w: Wish, status: Wish['status']) {
    const { error } = await db()!.from('birthday_wishes').update({ status }).eq('id', w.id);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setList((l) => (filter === 'all' ? l?.map((x) => (x.id === w.id ? { ...x, status } : x)) : l?.filter((x) => x.id !== w.id)) ?? l);
    nav.refreshCounts();
  }
  async function remove(w: Wish) {
    if (!confirm(`Delete the wish from ${w.name}? This can't be undone.`)) return;
    await db()!.from('birthday_wishes').delete().eq('id', w.id);
    setList((l) => l?.filter((x) => x.id !== w.id) ?? l);
    nav.refreshCounts();
  }

  const selection = useSelection((list ?? []).map((w) => w.id));
  async function bulk(ids: string[], status: Wish['status'] | 'delete') {
    if (status === 'delete') await db()!.from('birthday_wishes').delete().in('id', ids);
    else await db()!.from('birthday_wishes').update({ status }).in('id', ids);
    await load(); nav.refreshCounts();
  }

  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          {(['pending', 'approved', 'hidden', 'all'] as const).map((f) => <button aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        </div>
        <div class="adm-actions">
          <a class="adm-btn" href={`${BIRTHDAY_URL}/?preview=birthday`} target="_blank" rel="noopener" title="See the site as it will look on the day">Preview the day ↗</a>
          <a class="adm-btn" href={BIRTHDAY_URL} target="_blank" rel="noopener">View site ↗</a>
        </div>
      </div>
      <p class="adm-muted adm-small">Approved wishes appear on the birthday site from the day itself. Until then they stay sealed, so only you can see them here.</p>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      {!!list?.length && <SelectAll selection={selection} />}
      <BulkBar selection={selection} actions={[
        { label: 'Approve', run: (ids) => bulk(ids, 'approved') },
        { label: 'Hide', run: (ids) => bulk(ids, 'hidden') },
        { label: 'Delete', danger: true, confirm: 'Delete {n} wishes?', run: (ids) => bulk(ids, 'delete') },
      ]} />
      {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? (
        <div class="adm-card adm-empty"><p>{filter === 'pending' ? 'No wishes waiting for approval.' : 'Nothing here yet.'}</p></div>
      ) : (
        <ul class="adm-cards">
          {list.map((w) => (
            <li class={`adm-card ${w.status === 'pending' ? 'unread' : ''} ${selection.has(w.id) ? 'sel' : ''}`}>
              <div class="adm-card-head">
                <input type="checkbox" class="adm-card-cb" aria-label={`Select wish from ${w.name}`} checked={selection.has(w.id)} onChange={() => selection.toggle(w.id)} />
                <span class="adm-grow">
                  <strong class="adm-title">{w.name}</strong>
                  <span class="adm-muted adm-small">{fmtDate(w.created_at)}</span>
                </span>
                <span class={`adm-pill ${w.status === 'approved' ? 'published' : w.status === 'pending' ? 'pending' : 'rejected'}`}>{w.status}</span>
              </div>
              <p class="adm-pre" style="margin:.6rem 0">{w.message}</p>
              <div class="adm-actions">
                {w.status !== 'approved' && <button class="adm-btn sm primary" onClick={() => setStatus(w, 'approved')}>Approve</button>}
                {w.status !== 'hidden' && <button class="adm-btn sm" onClick={() => setStatus(w, 'hidden')}>Hide</button>}
                {w.status === 'approved' && <button class="adm-btn sm" onClick={() => setStatus(w, 'pending')}>Unapprove</button>}
                <button class="adm-btn sm danger" onClick={() => remove(w)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
