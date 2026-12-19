import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { marked } from 'marked';
import { db, slugify, fmtDate, words } from './db';
import type { Nav } from './AdminApp';
import { publish } from './publish';
import { showHistory, openPreview, accessToken, clearDraft, LivePreview } from './extras';
import { useUnsaved } from './unsaved';
import { RestoreBanner } from './Restore';
import { useSelection, BulkBar } from './Bulk';
import { siteUrl } from './hosts';

interface Post {
  id?: string; slug: string; title: string; excerpt: string | null; content: string; category: string | null;
  cover_url: string | null; author_name: string; status: 'draft' | 'published'; published_at: string | null; updated_at?: string; newsletter_sent_at?: string | null;
  seo_title?: string | null; seo_description?: string | null; og_image_url?: string | null;
}
const empty = (): Post => ({ slug: '', title: '', excerpt: '', content: '', category: '', cover_url: '', author_name: 'Bismark Agyapong', status: 'draft', published_at: null });

export function Posts({ nav, editId }: { nav: Nav; editId?: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [editing, setEditing] = useState<Post | null>(null);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');

  async function load() {
    const { data } = await db()!.from('posts').select('id,slug,title,excerpt,category,status,published_at,updated_at,author_name,cover_url,content,newsletter_sent_at,seo_title,seo_description,og_image_url').order('updated_at', { ascending: false });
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

  const shown = (posts ?? []).filter((p) => filter === 'all' || p.status === filter);
  const selection = useSelection(shown.map((p) => p.id!));
  async function bulk(ids: string[], change: 'published' | 'draft' | 'delete') {
    const q = db()!.from('posts');
    if (change === 'delete') await q.delete().in('id', ids);
    else if (change === 'draft') await q.update({ status: 'draft' }).in('id', ids);
    else {
      // keep existing publish dates; posts that never went live get "now"
      await q.update({ status: 'published' }).in('id', ids).not('published_at', 'is', null);
      await q.update({ status: 'published', published_at: new Date().toISOString() }).in('id', ids).is('published_at', null);
    }
    const slugs = (posts ?? []).filter((p) => ids.includes(p.id!)).map((p) => `/blog/${p.slug}`);
    await load();
    publish(change === 'published' ? [...slugs, '/blog'] : []);
  }

  if (editing) return <Editor post={editing} onClose={() => { setEditing(null); nav.go('posts'); load(); }} />;
  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          {(['all', 'published', 'draft'] as const).map((f) => <button aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        </div>
        <button class="adm-btn primary" onClick={() => setEditing(empty())}>New post</button>
      </div>
      <BulkBar selection={selection} actions={[
        { label: 'Publish', run: (ids) => bulk(ids, 'published') },
        { label: 'Unpublish', run: (ids) => bulk(ids, 'draft') },
        { label: 'Delete', danger: true, confirm: 'Delete {n} posts? This can\'t be undone.', run: (ids) => bulk(ids, 'delete') },
      ]} />
      {posts === null ? <p class="adm-muted">Loading…</p> : shown.length === 0 ? (
        <div class="adm-card adm-empty"><p>No posts yet.</p><button class="adm-btn primary" onClick={() => setEditing(empty())}>Write your first post</button></div>
      ) : (
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th class="adm-cb"><input type="checkbox" aria-label="Select all posts" checked={selection.allOn} onChange={selection.toggleAll} /></th><th>Title</th><th>Status</th><th>Updated</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {shown.map((p) => (
                <tr class={selection.has(p.id!) ? 'sel' : ''}>
                  <td class="adm-cb"><input type="checkbox" aria-label={`Select ${p.title}`} checked={selection.has(p.id!)} onChange={() => selection.toggle(p.id!)} /></td>
                  <td><button class="adm-linkish" onClick={() => setEditing(p)}>{p.title}</button><div class="adm-muted adm-small">/blog/{p.slug}</div></td>
                  <td><span class={`adm-pill ${p.status}`}>{p.status === 'published' && p.published_at && new Date(p.published_at) > new Date() ? 'scheduled' : p.status}</span></td>
                  <td class="adm-small">{fmtDate(p.updated_at)}</td>
                  <td class="adm-row-actions">
                    {p.status === 'published' && <a class="adm-btn sm" href={siteUrl(`/blog/${p.slug}`)} target="_blank" rel="noopener">View</a>}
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
  const [savedJson, setSavedJson] = useState(() => JSON.stringify({ ...post }));
  const draftKey = `post:${post.id ?? 'new'}`;
  useUnsaved(draftKey, JSON.stringify(p) !== savedJson, () => p);
  const [slugTouched, setSlugTouched] = useState(Boolean(post.id));
  const [tab, setTab] = useState<'visual' | 'write' | 'preview'>('visual');
  const [richKey, setRichKey] = useState(0);
  const [Rich, setRich] = useState<ComponentType<{ value: string; onChange: (md: string) => void }> | null>(null);
  useEffect(() => { if (tab === 'visual' && !Rich) import('./RichEditor').then((m) => setRich(() => m.default)); }, [tab]);
  const missingAlt = (p.content.match(/!\[\s*\]\([^)]*\)/g) ?? []).length;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [nlBusy, setNlBusy] = useState(false);
  const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
  const scheduled = p.status === 'published' && p.published_at && new Date(p.published_at) > new Date();

  async function sendNewsletter(test: boolean) {
    if (!p.id || p.status !== 'published') { setMsg({ kind: 'error', text: 'Publish the post first.' }); return; }
    if (!test && !confirm(p.newsletter_sent_at ? 'This post was already emailed. Send it again to all subscribers?' : 'Email this post to all confirmed subscribers now?')) return;
    setNlBusy(true);
    const res = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await accessToken()}` }, body: JSON.stringify({ postId: p.id, test }) });
    const data = await res.json().catch(() => ({}));
    setNlBusy(false);
    if (!res.ok) { setMsg({ kind: 'error', text: data.error || 'Could not send.' }); return; }
    if (!test) setP((o) => ({ ...o, newsletter_sent_at: new Date().toISOString() }));
    setMsg({ kind: 'ok', text: test ? 'Test email sent to you.' : `Emailed to ${data.sent} subscriber${data.sent === 1 ? '' : 's'}.` });
  }

  const preview = useMemo(() => (tab === 'preview' ? (marked.parse(p.content || '*Nothing to preview yet.*', { async: false }) as string) : ''), [tab, p.content]);

  const set = <K extends keyof Post>(k: K, v: Post[K]) => setP((old) => {
    const next = { ...old, [k]: v };
    if (k === 'title' && !slugTouched) next.slug = slugify(String(v));
    return next;
  });

  const [live, setLive] = useState(false);
  const liveSlug = slugify(p.slug || p.title);

  async function save(status?: 'draft' | 'published') {
    const data = { ...p, status: status ?? p.status };
    if (!data.title.trim()) { setMsg({ kind: 'error', text: 'Add a title.' }); return; }
    data.slug = slugify(data.slug || data.title);
    if (data.status === 'published' && !data.published_at) data.published_at = new Date().toISOString();
    const row = {
      slug: data.slug, title: data.title.trim(), excerpt: data.excerpt?.trim() || null, content: data.content,
      category: data.category?.trim() || null, cover_url: data.cover_url?.trim() || null,
      author_name: data.author_name.trim() || 'Bismark Agyapong', status: data.status, published_at: data.published_at,
      seo_title: data.seo_title?.trim() || null, seo_description: data.seo_description?.trim() || null, og_image_url: data.og_image_url?.trim() || null,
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
    setSavedJson(JSON.stringify(saved));
    void clearDraft(`post:${(saved as Post).slug}`);
    setSlugTouched(true);
    setMsg({ kind: 'ok', text: data.status === 'published' ? `Published. ${await publish([`/blog/${data.slug}`, '/blog'])}` : 'Saved as draft.' });
  }

  return (
    <div class={`adm-editor${live ? ' adm-live-pad' : ''}`}>
      {live && <LivePreview float draftKey={`post:${liveSlug}`} value={{ ...p, slug: liveSlug, created_at: p.published_at ?? new Date().toISOString() }} path={`blog/${liveSlug}`} onClose={() => setLive(false)} />}
      <div class="adm-toolbar">
        <button class="adm-btn" onClick={() => { if (JSON.stringify(p) === savedJson || confirm('Leave without saving? A copy of your changes is kept on this device.')) onClose(); }}>← Back to posts</button>
        <div class="adm-actions">
          {p.id && p.status === 'published' && !scheduled && <a class="adm-btn" href={siteUrl(`/blog/${p.slug}`)} target="_blank" rel="noopener">View live ↗</a>}
          <button class="adm-btn" aria-pressed={live} title="See the post beside the editor as you type" onClick={() => setLive(!live)}>{live ? 'Hide preview' : 'Live preview'}</button>
          <button class="adm-btn" onClick={() => { const slug = slugify(p.slug || p.title); openPreview(`post:${slug}`, { ...p, slug, created_at: p.published_at ?? new Date().toISOString(), updated_at: new Date().toISOString() }, `blog/${slug}`); }}>Preview ↗</button>
          {p.id && <button class="adm-btn" onClick={() => showHistory('posts', p.id!, p.title, (d) => { setP({ ...p, ...d } as Post); setRichKey((k) => k + 1); setMsg({ kind: 'ok', text: 'Older version loaded. Click Update/Save to keep it.' }); })}>History</button>}
          {p.status === 'published'
            ? <button class="adm-btn" disabled={busy} onClick={() => save('draft')}>Unpublish</button>
            : <button class="adm-btn" disabled={busy} onClick={() => save('draft')}>Save draft</button>}
          <button class="adm-btn primary" data-save disabled={busy} onClick={() => save('published')}>{p.status === 'published' ? 'Update' : 'Publish'}</button>
        </div>
      </div>
      <RestoreBanner storageKey={draftKey} savedAt={post.updated_at} current={post} onRestore={(v: Post) => { setP({ ...v, id: post.id }); setRichKey((k) => k + 1); }} />
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <div class="adm-editor-grid">
        <div class="adm-card">
          <label class="adm-field"><span>Title</span>
            <input class="adm-input lg" value={p.title} onInput={(e) => set('title', e.currentTarget.value)} placeholder="Post title" />
          </label>
          <div class="adm-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'visual'} onClick={() => { if (tab !== 'visual') setRichKey((k) => k + 1); setTab('visual'); }}>Visual</button>
            <button role="tab" aria-selected={tab === 'write'} onClick={() => setTab('write')}>Markdown</button>
            <button role="tab" aria-selected={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
            <span class="adm-muted adm-small">{words(p.content)} words</span>
          </div>
          {missingAlt > 0 && <p class="adm-msg warn">⚠ {missingAlt} image{missingAlt === 1 ? ' has' : 's have'} no description (alt text). In Markdown, write it between the brackets: <code>![a short description](…)</code>.</p>}
          {tab === 'visual'
            ? (Rich ? <Rich key={richKey} value={p.content} onChange={(md) => set('content', md)} /> : <p class="adm-muted">Loading editor…</p>)
            : tab === 'write'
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
          <details class="adm-group" open={!!(p.seo_title || p.seo_description || p.og_image_url)}>
            <summary>SEO &amp; sharing</summary>
            <label class="adm-field"><span>Search title</span>
              <input class="adm-input" value={p.seo_title ?? ''} placeholder={p.title} maxLength={70} onInput={(e) => set('seo_title', e.currentTarget.value)} />
              <small class={`adm-muted ${(p.seo_title || p.title).length > 60 ? 'adm-err' : ''}`}>{(p.seo_title || p.title).length}/60 characters</small>
            </label>
            <label class="adm-field"><span>Search description</span>
              <textarea class="adm-input" rows={3} maxLength={200} value={p.seo_description ?? ''} placeholder={p.excerpt ?? ''} onInput={(e) => set('seo_description', e.currentTarget.value)} />
              <small class={`adm-muted ${(p.seo_description || p.excerpt || '').length > 160 ? 'adm-err' : ''}`}>{(p.seo_description || p.excerpt || '').length}/160 characters</small>
            </label>
            <label class="adm-field"><span>Share image URL</span>
              <input class="adm-input" type="url" value={p.og_image_url ?? ''} placeholder="Blank = cover image, or an auto-made image" onInput={(e) => set('og_image_url', e.currentTarget.value)} />
            </label>
            <SeoPreview title={p.seo_title || p.title} description={p.seo_description || p.excerpt || ''} slug={slugify(p.slug || p.title)} image={p.og_image_url || p.cover_url || `/api/og?title=${encodeURIComponent((p.seo_title || p.title).slice(0, 120))}&kicker=${encodeURIComponent(p.category || 'Blog')}`} />
          </details>
          <label class="adm-field"><span>Publish date</span>
            <input class="adm-input" type="datetime-local" value={toLocal(p.published_at)} onInput={(e) => set('published_at', e.currentTarget.value ? new Date(e.currentTarget.value).toISOString() : null)} />
            <small class="adm-muted">Blank = now. Pick a future date, then Publish, to schedule the post.</small>
          </label>
          <p class="adm-muted adm-small">Status: <span class={`adm-pill ${p.status}`}>{scheduled ? 'scheduled' : p.status}</span>{p.published_at && <> · {scheduled ? 'goes live' : 'published'} {fmtDate(p.published_at)}</>}</p>
          <div class="adm-nl">
            <span class="adm-label">Newsletter</span>
            {p.newsletter_sent_at ? <p class="adm-small adm-muted">Emailed to subscribers {fmtDate(p.newsletter_sent_at)}</p> : <p class="adm-small adm-muted">Not emailed yet.</p>}
            <div class="adm-actions">
              <button class="adm-btn sm" disabled={nlBusy || !p.id || p.status !== 'published'} onClick={() => sendNewsletter(true)}>Send me a test</button>
              <button class="adm-btn sm primary" disabled={nlBusy || !p.id || p.status !== 'published' || !!scheduled} onClick={() => sendNewsletter(false)}>{nlBusy ? 'Sending…' : 'Email to subscribers'}</button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** How the post looks in Google results and when shared on X / social media. */
function SeoPreview({ title, description, slug, image }: { title: string; description: string; slug: string; image: string }) {
  const desc = description.length > 160 ? description.slice(0, 157) + '…' : description;
  const t = title.length > 60 ? title.slice(0, 57) + '…' : title;
  return (
    <div class="adm-seo">
      <span class="adm-label">Google preview</span>
      <div class="adm-serp">
        <span class="adm-serp-url">lordbismark.me › blog › {slug || 'your-post'}</span>
        <span class="adm-serp-title">{t || 'Post title'} — Lord Bismark</span>
        <span class="adm-serp-desc">{desc || 'Add an excerpt or search description so people know what the post is about.'}</span>
      </div>
      <span class="adm-label">Share preview</span>
      <div class="adm-card-preview">
        <img src={image} alt="" loading="lazy" />
        <div><span>lordbismark.me</span><strong>{t || 'Post title'}</strong><p>{desc}</p></div>
      </div>
    </div>
  );
}
