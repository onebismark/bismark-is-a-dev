import { useEffect, useMemo, useState } from 'preact/hooks';
import { marked } from 'marked';
import { db, fmtDate, slugify, words } from './db';
import type { Nav } from './AdminApp';
import { ReplyBox } from './extras';
import { useSelection, BulkBar, SelectAll } from './Bulk';
import { siteUrl } from './hosts';

interface Sub {
  id: string; full_name: string; email: string; website: string | null; bio: string | null; title: string;
  category: string | null; excerpt: string | null; content: string; topics: string[]; image_urls: string[];
  status: 'pending' | 'approved' | 'rejected'; admin_notes: string | null; post_id: string | null; created_at: string; reviewed_at: string | null; replied_at?: string | null;
}
type Filter = 'pending' | 'approved' | 'rejected' | 'all';

export function Guest({ nav }: { nav: Nav }) {
  const [filter, setFilter] = useState<Filter>('pending');
  const [list, setList] = useState<Sub[] | null>(null);
  const [open, setOpen] = useState<Sub | null>(null);

  async function load() {
    let q = db()!.from('guest_submissions').select('*').order('created_at', { ascending: false });
    if (filter !== 'all') q = q.eq('status', filter);
    const { data } = await q;
    setList((data as Sub[]) ?? []);
  }
  useEffect(() => { setList(null); load(); }, [filter]);
  const selection = useSelection((list ?? []).map((s) => s.id));
  async function bulk(ids: string[], change: 'rejected' | 'delete') {
    if (change === 'delete') await db()!.from('guest_submissions').delete().in('id', ids);
    else await db()!.from('guest_submissions').update({ status: 'rejected', reviewed_at: new Date().toISOString() }).in('id', ids);
    await load(); nav.refreshCounts();
  }

  if (open) return <Review sub={open} nav={nav} onBack={() => { setOpen(null); load(); nav.refreshCounts(); }} />;

  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => <button aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        </div>
        <a class="adm-link" href={siteUrl("/guest")} target="_blank" rel="noopener">Public form ↗</a>
      </div>
      {!!list?.length && <SelectAll selection={selection} />}
      <BulkBar selection={selection} actions={[
        { label: 'Reject', run: (ids) => bulk(ids, 'rejected') },
        { label: 'Delete', danger: true, confirm: 'Delete {n} submissions?', run: (ids) => bulk(ids, 'delete') },
      ]} />
      {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? (
        <div class="adm-card adm-empty"><p>{filter === 'pending' ? 'No submissions waiting for review.' : 'Nothing here.'}</p></div>
      ) : (
        <ul class="adm-cards">
          {list.map((s) => (
            <li class={`adm-card adm-click adm-has-cb ${selection.has(s.id) ? 'sel' : ''}`}>
              <input type="checkbox" class="adm-card-cb adm-cb-abs" aria-label={`Select ${s.title}`} checked={selection.has(s.id)} onChange={() => selection.toggle(s.id)} />
              <button class="adm-row" onClick={() => setOpen(s)}>
                <span class="adm-card-head">
                  <span><strong class="adm-title">{s.title}</strong><span class="adm-muted adm-small">{s.full_name} · {fmtDate(s.created_at)} · {words(s.content)} words</span></span>
                  <span class={`adm-pill ${s.status}`}>{s.status}</span>
                </span>
                {s.excerpt && <span class="adm-muted">{s.excerpt}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Review({ sub, nav, onBack }: { sub: Sub; nav: Nav; onBack: () => void }) {
  const [s, setS] = useState(sub);
  const [notes, setNotes] = useState(sub.admin_notes ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const html = useMemo(() => marked.parse(s.content, { async: false }) as string, [s.content]);

  async function update(fields: Partial<Sub>) {
    const { data, error } = await db()!.from('guest_submissions').update({ ...fields, admin_notes: notes || null, reviewed_at: new Date().toISOString() }).eq('id', s.id).select().single();
    if (error) throw error;
    setS(data as Sub);
  }

  async function approve() {
    setBusy(true); setMsg(null);
    try {
      // Create a draft post from the submission, with a unique slug.
      const base = slugify(s.title);
      const { data: clash } = await db()!.from('posts').select('slug').like('slug', `${base}%`);
      const taken = new Set((clash ?? []).map((c) => c.slug));
      let slug = base;
      for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
      const bioLine = s.bio ? `\n\n---\n\n*About the author: ${s.bio}${s.website ? ` [Website](${s.website})` : ''}*` : '';
      const images = s.image_urls?.length ? `\n\n${s.image_urls.map((u) => `![](${u})`).join('\n\n')}` : '';
      const { data: post, error } = await db()!.from('posts').insert({
        slug, title: s.title, excerpt: s.excerpt, content: s.content + images + bioLine, category: s.category,
        author_name: s.full_name, status: 'draft',
      }).select('id').single();
      if (error) throw error;
      await update({ status: 'approved', post_id: post.id });
      setMsg({ kind: 'ok', text: 'Approved. A draft post was created, so review it and publish when ready.' });
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message ?? 'Could not approve.' });
    } finally { setBusy(false); }
  }

  async function reject() {
    setBusy(true);
    try { await update({ status: 'rejected' }); setMsg({ kind: 'ok', text: 'Marked as rejected.' }); }
    catch (e: any) { setMsg({ kind: 'error', text: e.message }); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!confirm('Delete this submission permanently?')) return;
    await db()!.from('guest_submissions').delete().eq('id', s.id);
    onBack();
  }

  const mail = `mailto:${s.email}?subject=${encodeURIComponent(`Your guest post: ${s.title}`)}`;

  return (
    <div>
      <div class="adm-toolbar">
        <button class="adm-btn" onClick={onBack}>← All submissions</button>
        <div class="adm-actions">
          <a class="adm-btn" href={mail}>Email author</a>
          {s.post_id
            ? <button class="adm-btn primary" onClick={() => nav.go('posts', { editPostId: s.post_id! })}>Open draft post</button>
            : <button class="adm-btn primary" disabled={busy} onClick={approve}>Approve → create draft</button>}
          {s.status !== 'rejected' && !s.post_id && <button class="adm-btn" disabled={busy} onClick={reject}>Reject</button>}
          <button class="adm-btn danger" onClick={remove}>Delete</button>
        </div>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <div class="adm-editor-grid">
        <article class="adm-card">
          <span class={`adm-pill ${s.status}`}>{s.status}</span>
          <h2 class="adm-h">{s.title}</h2>
          {s.excerpt && <p class="adm-lede">{s.excerpt}</p>}
          <div class="adm-preview prose" dangerouslySetInnerHTML={{ __html: html }} />
        </article>
        <aside class="adm-card adm-meta">
          <dl class="adm-dl">
            <dt>Author</dt><dd>{s.full_name}</dd>
            <dt>Email</dt><dd><a class="adm-link" href={mail}>{s.email}</a></dd>
            {s.website && <><dt>Website</dt><dd><a class="adm-link" href={s.website} target="_blank" rel="noopener nofollow">{s.website}</a></dd></>}
            {s.bio && <><dt>Bio</dt><dd>{s.bio}</dd></>}
            <dt>Category</dt><dd>{s.category || '—'}</dd>
            {s.topics?.length > 0 && <><dt>Topics</dt><dd>{s.topics.join(', ')}</dd></>}
            <dt>Length</dt><dd>{words(s.content)} words</dd>
            <dt>Submitted</dt><dd>{fmtDate(s.created_at)}</dd>
            {s.reviewed_at && <><dt>Reviewed</dt><dd>{fmtDate(s.reviewed_at)}</dd></>}
          </dl>
          {s.image_urls?.length > 0 && (
            <div><span class="adm-label">Images</span><ul class="adm-small">{s.image_urls.map((u) => <li><a class="adm-link" href={u} target="_blank" rel="noopener nofollow">{u}</a></li>)}</ul></div>
          )}
          <div class="adm-field"><span>Reply to the author</span>
            <ReplyBox kind="guest" id={s.id} to={s.email} defaultSubject={`Your guest post: ${s.title}`} repliedAt={s.replied_at} onSent={() => setS({ ...s, replied_at: new Date().toISOString() })} />
          </div>
          <label class="adm-field"><span>Private notes</span>
            <textarea class="adm-input" rows={4} value={notes} onInput={(e) => setNotes(e.currentTarget.value)} onBlur={() => notes !== (s.admin_notes ?? '') && update({}).catch(() => {})} />
          </label>
        </aside>
      </div>
    </div>
  );
}
