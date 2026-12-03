import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { publish } from './publish';
import type { Nav } from './AdminApp';
import { useSelection, BulkBar, SelectAll } from './Bulk';
import { siteUrl } from './hosts';

interface Comment { id: string; post_slug: string; name: string; email: string | null; body: string; status: 'pending' | 'approved' | 'spam'; is_author: boolean; created_at: string }
type Filter = 'pending' | 'approved' | 'spam' | 'all';

export function Comments({ nav }: { nav: Nav }) {
  const [filter, setFilter] = useState<Filter>('pending');
  const [list, setList] = useState<Comment[] | null>(null);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function load() {
    let q = db()!.from('comments').select('*').order('created_at', { ascending: false }).limit(300);
    if (filter !== 'all') q = q.eq('status', filter);
    const { data, error } = await q;
    if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
    const rows = (data as Comment[]) ?? [];
    setList(rows);
    const slugs = [...new Set(rows.map((c) => c.post_slug))];
    if (slugs.length) {
      const { data: posts } = await db()!.from('posts').select('slug,title').in('slug', slugs);
      setTitles(Object.fromEntries((posts ?? []).map((p: { slug: string; title: string }) => [p.slug, p.title])));
    }
  }
  useEffect(() => { setList(null); load(); }, [filter]);

  async function setStatus(c: Comment, status: Comment['status']) {
    await db()!.from('comments').update({ status }).eq('id', c.id);
    setList((l) => (filter === 'all' ? l?.map((x) => (x.id === c.id ? { ...x, status } : x)) : l?.filter((x) => x.id !== c.id)) ?? l);
    nav.refreshCounts();
    if (status === 'approved' || c.status === 'approved') publish();
  }
  async function remove(c: Comment) {
    if (!confirm(`Delete the comment from ${c.name}?`)) return;
    await db()!.from('comments').delete().eq('id', c.id);
    setList((l) => l?.filter((x) => x.id !== c.id) ?? l);
    nav.refreshCounts();
    if (c.status === 'approved') publish();
  }
  async function sendReply(c: Comment) {
    if (!reply.trim()) return;
    const { data: session } = await db()!.auth.getSession();
    const name = (session.session?.user.user_metadata?.full_name as string) || 'Bismark Agyapong';
    const { error } = await db()!.from('comments').insert({ post_slug: c.post_slug, name, body: reply.trim(), status: 'approved', is_author: true });
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    if (c.status === 'pending') await db()!.from('comments').update({ status: 'approved' }).eq('id', c.id);
    setReply(''); setReplyTo(null);
    setMsg({ kind: 'ok', text: 'Reply posted and the comment approved. ' + (await publish()) });
    nav.refreshCounts(); load();
  }

  const selection = useSelection((list ?? []).map((c) => c.id));
  async function bulk(ids: string[], status: Comment['status'] | 'delete') {
    const touchedApproved = (list ?? []).some((c) => ids.includes(c.id) && c.status === 'approved') || status === 'approved';
    if (status === 'delete') await db()!.from('comments').delete().in('id', ids);
    else await db()!.from('comments').update({ status }).in('id', ids);
    await load(); nav.refreshCounts();
    if (touchedApproved) publish();
  }

  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          {(['pending', 'approved', 'spam', 'all'] as const).map((f) => <button aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        </div>
        <span class="adm-muted adm-small">Approved comments appear under the post within a minute.</span>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      {!!list?.length && <SelectAll selection={selection} />}
      <BulkBar selection={selection} actions={[
        { label: 'Approve', run: (ids) => bulk(ids, 'approved') },
        { label: 'Mark as spam', run: (ids) => bulk(ids, 'spam') },
        { label: 'Delete', danger: true, confirm: 'Delete {n} comments?', run: (ids) => bulk(ids, 'delete') },
      ]} />
      {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? <div class="adm-card adm-empty"><p>{filter === 'pending' ? 'No comments waiting for approval.' : 'Nothing here.'}</p></div> : (
        <ul class="adm-cards">
          {list.map((c) => (
            <li class={`adm-card ${c.status === 'pending' ? 'unread' : ''} ${selection.has(c.id) ? 'sel' : ''}`}>
              <div class="adm-card-head">
                <input type="checkbox" class="adm-card-cb" aria-label={`Select comment from ${c.name}`} checked={selection.has(c.id)} onChange={() => selection.toggle(c.id)} />
                <span class="adm-grow">
                  <strong class="adm-title">{c.name}{c.is_author && ' (you)'}</strong>
                  <span class="adm-muted adm-small">on <a class="adm-link" href={siteUrl(`/blog/${c.post_slug}#comments-h`)} target="_blank" rel="noopener">{titles[c.post_slug] ?? c.post_slug}</a> · {fmtDate(c.created_at)}{c.email ? ` · ${c.email}` : ''}</span>
                </span>
                <span class={`adm-pill ${c.status === 'approved' ? 'published' : c.status === 'pending' ? 'pending' : 'rejected'}`}>{c.status}</span>
              </div>
              <p class="adm-pre" style="margin:.6rem 0">{c.body}</p>
              <div class="adm-actions">
                {c.status !== 'approved' && <button class="adm-btn sm primary" onClick={() => setStatus(c, 'approved')}>Approve</button>}
                {!c.is_author && <button class="adm-btn sm" onClick={() => { setReplyTo(replyTo === c.id ? null : c.id); setReply(''); }}>Reply</button>}
                {c.status !== 'spam' && !c.is_author && <button class="adm-btn sm" onClick={() => setStatus(c, 'spam')}>Spam</button>}
                {c.status === 'approved' && <button class="adm-btn sm" onClick={() => setStatus(c, 'pending')}>Unapprove</button>}
                <button class="adm-btn sm danger" onClick={() => remove(c)}>Delete</button>
              </div>
              {replyTo === c.id && (
                <div class="adm-reply" style="margin-top:.7rem">
                  <label class="adm-field"><span>Your public reply (shown under the post, marked "Author")</span>
                    <textarea class="adm-input" rows={3} value={reply} onInput={(e) => setReply(e.currentTarget.value)} />
                  </label>
                  <div class="adm-actions"><button class="adm-btn primary sm" disabled={!reply.trim()} onClick={() => sendReply(c)}>Post reply</button><button class="adm-btn sm" onClick={() => setReplyTo(null)}>Cancel</button></div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
