import { useEffect, useMemo, useState } from 'preact/hooks';
import { marked } from 'marked';
import { db, slugify, fmtDate, words } from './db';
import type { Nav } from './AdminApp';
import { publish } from './publish';

interface Post {
  id?: string; slug: string; title: string; excerpt: string | null; content: string; category: string | null;
  cover_url: string | null; author_name: string; status: 'draft' | 'published'; published_at: string | null; updated_at?: string;
}
const empty = (): Post => ({ slug: '', title: '', excerpt: '', content: '', category: '', cover_url: '', author_name: 'Bismark Agyapong', status: 'draft', published_at: null });

export function Posts({ nav, editId }: { nav: Nav; editId?: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [editing, setEditing] = useState<Post | null>(null);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');

  async function load() {
    const { data } = await db()!.from('posts').select('id,slug,title,excerpt,category,status,published_at,updated_at,author_name,cover_url,content').order('updated_at', { ascending: false });
    setPosts((data as Post[]) ?? []);
    return (data as Post[]) ?? [];
  }

  useEffect(() => {
    load().then((list) => {
      if (editId === 'new') setEditing(empty());
      else if (editId) setEditing(list.find((p) => p.id === editId) ?? null);
    });
  }, [editId]);

  async function remove(p: Post) {
    if (!confirm(`Delete "${p.title}"? This can't be undone.`)) return;
    await db()!.from('posts').delete().eq('id', p.id!);
    load();
  }

  if (editing) return <Editor post={editing} onClose={() => { setEditing(null); nav.go('posts'); load(); }} />;

  const shown = (posts ?? []).filter((p) => filter === 'all' || p.status === filter);
  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          {(['all', 'published', 'draft'] as const).map((f) => <button aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        </div>
        <button class="adm-btn primary" onClick={() => setEditing(empty())}>New post</button>
      </div>
      {posts === null ? <p class="adm-muted">Loading…</p> : shown.length === 0 ? (
        <div class="adm-card adm-empty"><p>No posts yet.</p><button class="adm-btn primary" onClick={() => setEditing(empty())}>Write your first post</button></div>
      ) : (
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Title</th><th>Status</th><th>Updated</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {shown.map((p) => (
                <tr>
                  <td><button class="adm-linkish" onClick={() => setEditing(p)}>{p.title}</button><div class="adm-muted adm-small">/blog/{p.slug}</div></td>
                  <td><span class={`adm-pill ${p.status}`}>{p.status}</span></td>
                  <td class="adm-small">{fmtDate(p.updated_at)}</td>
                  <td class="adm-row-actions">
                    {p.status === 'published' && <a class="adm-btn sm" href={`/blog/${p.slug}`} target="_blank" rel="noopener">View</a>}
                    <button class="adm-btn sm" onClick={() => setEditing(p)}>Edit</button>
                    <button class="adm-btn sm danger" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Editor({ post, onClose }: { post: Post; onClose: () => void }) {
  const [p, setP] = useState<Post>({ ...post });
  const [slugTouched, setSlugTouched] = useState(Boolean(post.id));
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const preview = useMemo(() => (tab === 'preview' ? (marked.parse(p.content || '*Nothing to preview yet.*', { async: false }) as string) : ''), [tab, p.content]);

  const set = <K extends keyof Post>(k: K, v: Post[K]) => setP((old) => {
    const next = { ...old, [k]: v };
    if (k === 'title' && !slugTouched) next.slug = slugify(String(v));
    return next;
  });

  async function save(status?: 'draft' | 'published') {
    const data = { ...p, status: status ?? p.status };
    if (!data.title.trim()) { setMsg({ kind: 'error', text: 'Add a title.' }); return; }
    data.slug = slugify(data.slug || data.title);
    if (data.status === 'published' && !data.published_at) data.published_at = new Date().toISOString();
    const row = {
      slug: data.slug, title: data.title.trim(), excerpt: data.excerpt?.trim() || null, content: data.content,
      category: data.category?.trim() || null, cover_url: data.cover_url?.trim() || null,
      author_name: data.author_name.trim() || 'Bismark Agyapong', status: data.status, published_at: data.published_at,
    };
    setBusy(true); setMsg(null);
    const q = data.id ? db()!.from('posts').update(row).eq('id', data.id).select().single() : db()!.from('posts').insert(row).select().single();
    const { data: saved, error } = await q;
    setBusy(false);
    if (error) {
      setMsg({ kind: 'error', text: error.code === '23505' ? 'Another post already uses that URL slug. Change the slug.' : error.message });
      return;
    }
    setP(saved as Post);
    setSlugTouched(true);
    setMsg({ kind: 'ok', text: data.status === 'published' ? `Published. ${await publish()}` : 'Saved as draft.' });
  }

  return (
    <div class="adm-editor">
      <div class="adm-toolbar">
        <button class="adm-btn" onClick={onClose}>← Back to posts</button>
        <div class="adm-actions">
          {p.id && p.status === 'published' && <a class="adm-btn" href={`/blog/${p.slug}`} target="_blank" rel="noopener">View live ↗</a>}
          {p.status === 'published'
            ? <button class="adm-btn" disabled={busy} onClick={() => save('draft')}>Unpublish</button>
            : <button class="adm-btn" disabled={busy} onClick={() => save('draft')}>Save draft</button>}
          <button class="adm-btn primary" disabled={busy} onClick={() => save('published')}>{p.status === 'published' ? 'Update' : 'Publish'}</button>
        </div>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <div class="adm-editor-grid">
        <div class="adm-card">
          <label class="adm-field"><span>Title</span>
            <input class="adm-input lg" value={p.title} onInput={(e) => set('title', e.currentTarget.value)} placeholder="Post title" />
          </label>
          <div class="adm-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'write'} onClick={() => setTab('write')}>Write</button>
            <button role="tab" aria-selected={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
            <span class="adm-muted adm-small">{words(p.content)} words · Markdown</span>
          </div>
          {tab === 'write'
            ? <textarea class="adm-input adm-md" aria-label="Content (Markdown)" value={p.content} onInput={(e) => set('content', e.currentTarget.value)} placeholder={'## A heading\n\nWrite in **Markdown**. Links: [text](https://…), images: ![alt](https://…)'} />
            : <div class="adm-preview prose" dangerouslySetInnerHTML={{ __html: preview }} />}
        </div>
        <aside class="adm-card adm-meta">
          <label class="adm-field"><span>URL slug</span>
            <input class="adm-input" value={p.slug} onInput={(e) => { setSlugTouched(true); set('slug', e.currentTarget.value); }} />
            <small class="adm-muted">lordbismark.me/blog/{slugify(p.slug || p.title)}</small>
          </label>
          <label class="adm-field"><span>Excerpt</span>
            <textarea class="adm-input" rows={3} maxLength={400} value={p.excerpt ?? ''} onInput={(e) => set('excerpt', e.currentTarget.value)} placeholder="One or two sentences for the blog list and search results" />
          </label>
          <label class="adm-field"><span>Category</span>
            <input class="adm-input" value={p.category ?? ''} onInput={(e) => set('category', e.currentTarget.value)} placeholder="Web Development" />
          </label>
          <label class="adm-field"><span>Cover image URL</span>
            <input class="adm-input" type="url" value={p.cover_url ?? ''} onInput={(e) => set('cover_url', e.currentTarget.value)} placeholder="https://…" />
          </label>
          <label class="adm-field"><span>Author</span>
            <input class="adm-input" value={p.author_name} onInput={(e) => set('author_name', e.currentTarget.value)} />
          </label>
          <p class="adm-muted adm-small">Status: <span class={`adm-pill ${p.status}`}>{p.status}</span>{p.published_at && <> · first published {fmtDate(p.published_at)}</>}</p>
        </aside>
      </div>
    </div>
  );
}
