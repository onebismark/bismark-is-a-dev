import { useEffect, useRef, useState } from 'preact/hooks';
import { db, slugify, fmtDate, friendlyError } from './db';
import { publish } from './publish';
import { pickMedia } from './Media';
import { showHistory, openPreview } from './extras';
import seedPages from '../../content/seed-pages.json';

interface Page {
  slug: string; title: string; description: string; noindex: boolean; og_type: string;
  body_html: string; page_css: string; page_js: string; published: boolean; sort_order: number; updated_at?: string;
}
type Row = Page & { state: 'default' | 'edited' | 'hidden' | 'new' };

const seeds = seedPages as Page[];
const RESERVED = ['', 'index', 'blog', 'tools', 'projects', 'api', 'cms-dashboard', 'guest-admin', '404'];
const template = seeds.find((p) => p.slug === 'about')!;

const newPage = (): Page => ({
  slug: '', title: 'New page', description: '', noindex: false, og_type: 'website', published: true, sort_order: 100,
  page_css: template.page_css,
  page_js: '',
  body_html: `<div class="container">
<header class="page-header">
<div class="page-tag">New</div>
<h1 class="page-title">Page <span class="accent">title</span></h1>
<p class="page-subtitle">A short subtitle for this page.</p>
</header>
<div class="page-content">
<section class="content-section">
<h2 class="section-heading">Section heading</h2>
<p>Write your content here. Click any text to edit it.</p>
</section>
</div>
</div>`,
});

export function Pages() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState<{ page: Page; isNew: boolean; isSeed: boolean } | null>(null);
  const [q, setQ] = useState('');

  async function load() {
    const { data } = await db()!.from('pages').select('*');
    const saved = new Map(((data ?? []) as Page[]).map((p) => [p.slug, p]));
    const list: Row[] = seeds.map((s) => {
      const d = saved.get(s.slug);
      return d ? { ...d, state: d.published ? 'edited' : 'hidden' } : { ...s, state: 'default' };
    });
    for (const d of saved.values()) if (!seeds.some((s) => s.slug === d.slug)) list.push({ ...d, state: d.published ? 'new' : 'hidden' });
    setRows(list.sort((a, b) => a.sort_order - b.sort_order || a.slug.localeCompare(b.slug)));
  }
  useEffect(() => { load(); }, []);

  if (editing) return <PageEditor {...editing} onClose={() => { setEditing(null); load(); }} />;

  const shown = (rows ?? []).filter((r) => !q || `${r.slug} ${r.title}`.toLowerCase().includes(q.toLowerCase()));
  const label = { default: 'original', edited: 'edited', hidden: 'hidden', new: 'new page' } as const;

  return (
    <>
      <div class="adm-toolbar">
        <input class="adm-input adm-search" type="search" placeholder="Search pages…" aria-label="Search pages" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <button class="adm-btn primary" onClick={() => setEditing({ page: newPage(), isNew: true, isSeed: false })}>New page</button>
      </div>
      {rows === null ? <p class="adm-muted">Loading…</p> : (
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Page</th><th>Status</th><th>Updated</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr>
                  <td>
                    <button class="adm-linkish" onClick={() => setEditing({ page: r, isNew: false, isSeed: seeds.some((s) => s.slug === r.slug) })}>{r.title.split(' — ')[0]}</button>
                    <div class="adm-muted adm-small">/{r.slug}{r.noindex ? ' · hidden from search' : ''}</div>
                  </td>
                  <td><span class={`adm-pill ${r.state === 'hidden' ? 'rejected' : r.state === 'default' ? '' : 'published'}`}>{label[r.state]}</span></td>
                  <td class="adm-small">{r.updated_at ? fmtDate(r.updated_at) : '—'}</td>
                  <td class="adm-row-actions">
                    {r.state !== 'hidden' && <a class="adm-btn sm" href={`/${r.slug}`} target="_blank" rel="noopener">View</a>}
                    <button class="adm-btn sm" onClick={() => setEditing({ page: r, isNew: false, isSeed: seeds.some((s) => s.slug === r.slug) })}>Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p class="adm-muted adm-small" style="margin-top:1rem">The homepage, blog, projects and tools have their own sections in the menu.</p>
    </>
  );
}

function PageEditor({ page, isNew, isSeed, onClose }: { page: Page; isNew: boolean; isSeed: boolean; onClose: () => void }) {
  const [p, setP] = useState<Page>({ ...page });
  const [tab, setTab] = useState<'visual' | 'html' | 'css' | 'js' | 'settings'>('visual');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [savedJson, setSavedJson] = useState(JSON.stringify(page));
  const frame = useRef<HTMLIFrameElement>(null);
  const set = <K extends keyof Page>(k: K, v: Page[K]) => setP((o) => ({ ...o, [k]: v }));

  // pull edits out of the visual editor
  const fromVisual = () => {
    const main = frame.current?.contentDocument?.querySelector('main');
    if (main) {
      main.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
      return main.innerHTML.trim();
    }
    return p.body_html;
  };
  const current = (): Page => (tab === 'visual' ? { ...p, body_html: fromVisual() } : p);
  const switchTab = (t: typeof tab) => { if (tab === 'visual') set('body_html', fromVisual()); setTab(t); };

  // build the visual editor document
  useEffect(() => {
    if (tab !== 'visual' || !frame.current) return;
    const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((n) => n.outerHTML).join('\n');
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    frame.current.srcdoc = `<!doctype html><html lang="en" data-theme="${theme}"><head><meta charset="utf-8"><base href="${location.origin}/" target="_blank">${styles}<style>${p.page_css.replace(/<\/style/gi, '')}</style>
      <style>html,body{min-height:100%} body{display:block} main{outline:none;min-height:60vh;padding-bottom:3rem} main *:hover{outline:1px dashed color-mix(in srgb, var(--gold) 50%, transparent);outline-offset:2px} a{pointer-events:auto}</style></head>
      <body><main id="main" class="site-main" contenteditable="true" spellcheck="true">${p.body_html}</main></body></html>`;
  }, [tab, p.page_css]);

  const cmd = (name: string, arg?: string) => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    doc.querySelector('main')?.focus();
    doc.execCommand(name, false, arg);
  };
  const addLink = () => { const url = prompt('Link to (URL or /page):', 'https://'); if (url) cmd('createLink', url); };
  const addImage = () => pickMedia((url) => cmd('insertHTML', `<img src="${url}" alt="" loading="lazy" style="max-width:100%;border-radius:12px">`));

  const dirty = () => JSON.stringify(current()) !== savedJson;

  async function save(published = current().published) {
    const data = { ...current(), published };
    const slug = isNew ? slugify(data.slug || data.title) : data.slug;
    if (RESERVED.includes(slug)) { setMsg({ kind: 'error', text: `"/${slug}" is used by the site itself. Choose another URL.` }); return; }
    if (!data.title.trim()) { setMsg({ kind: 'error', text: 'Add a page title.' }); return; }
    setBusy(true); setMsg(null);
    if (isNew) {
      const { data: exists } = await db()!.from('pages').select('slug').eq('slug', slug).maybeSingle();
      if (exists || seeds.some((s) => s.slug === slug)) { setBusy(false); setMsg({ kind: 'error', text: `A page at /${slug} already exists.` }); return; }
    }
    const row = {
      slug, title: data.title.trim(), description: data.description.trim(), noindex: data.noindex, og_type: data.og_type || 'website',
      body_html: data.body_html, page_css: data.page_css, page_js: data.page_js, published: data.published, sort_order: data.sort_order ?? 100,
    };
    const { error } = await db()!.from('pages').upsert(row);
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setP(row as Page); setSavedJson(JSON.stringify(row));
    setMsg({ kind: 'ok', text: `${published ? '' : 'Page hidden. '}${await publish()}` });
    if (isNew) onClose();
  }

  async function changeUrl() {
    const input = prompt(`New URL for this page (the part after lordbismark.me/).\nThe old address /${p.slug} will redirect to the new one automatically.`, p.slug);
    if (!input) return;
    const next = slugify(input);
    if (next === p.slug) return;
    if (RESERVED.includes(next)) { setMsg({ kind: 'error', text: `"/${next}" is used by the site itself.` }); return; }
    const { data: exists } = await db()!.from('pages').select('slug').eq('slug', next).maybeSingle();
    if (exists || seeds.some((x) => x.slug === next)) { setMsg({ kind: 'error', text: `A page at /${next} already exists.` }); return; }
    setBusy(true);
    const data = current();
    const row = { slug: next, title: data.title, description: data.description, noindex: data.noindex, og_type: data.og_type || 'website',
      body_html: data.body_html, page_css: data.page_css, page_js: data.page_js, published: true, sort_order: data.sort_order ?? 100 };
    let { error } = await db()!.from('pages').insert(row);
    if (!error) {
      // the built-in page at the old URL is hidden; a custom page is removed
      ({ error } = isSeed
        ? await db()!.from('pages').upsert({ ...row, slug: p.slug, published: false })
        : await db()!.from('pages').delete().eq('slug', p.slug));
    }
    if (!error) ({ error } = await db()!.from('redirects').upsert({ from_path: `/${p.slug}`, to_path: `/${next}`, permanent: true }));
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    await publish();
    alert(`Moved to /${next}. Visitors to /${p.slug} are redirected there.`);
    onClose();
  }

  async function restore() {
    if (!confirm('Restore the original version of this page? Your edits will be lost.')) return;
    setBusy(true);
    await db()!.from('pages').delete().eq('slug', p.slug);
    setBusy(false);
    await publish();
    onClose();
  }

  async function del() {
    if (!confirm(`Delete /${p.slug} permanently?`)) return;
    await db()!.from('pages').delete().eq('slug', p.slug);
    await publish();
    onClose();
  }

  return (
    <div class="adm-editor">
      <div class="adm-toolbar adm-sticky">
        <button class="adm-btn" onClick={() => { if (!dirty() || confirm('Leave without saving your changes?')) onClose(); }}>← All pages</button>
        <div class="adm-actions">
          {!isNew && p.published && <a class="adm-btn" href={`/${p.slug}`} target="_blank" rel="noopener">View ↗</a>}
          <button class="adm-btn" title="See your unsaved changes" onClick={() => { const d = current(); const slug = isNew ? slugify(d.slug || d.title) : d.slug; openPreview(`page:${slug}`, d, slug); }}>Preview</button>
          {!isNew && <button class="adm-btn" onClick={() => showHistory('pages', p.slug, p.title.split(' — ')[0], (d) => {
            setP({ ...p, ...d } as Page); setTab('html');
            setMsg({ kind: 'ok', text: 'Older version loaded. Check it, then click Save & publish to make it live.' });
          })}>History</button>}
          {!isNew && <button class="adm-btn" disabled={busy} onClick={changeUrl}>Change URL</button>}
          {!isNew && isSeed && <button class="adm-btn" disabled={busy} onClick={restore}>Restore original</button>}
          {!isNew && !isSeed && <button class="adm-btn danger" disabled={busy} onClick={del}>Delete</button>}
          {!isNew && (p.published
            ? <button class="adm-btn" disabled={busy} onClick={() => save(false)}>Hide page</button>
            : <button class="adm-btn" disabled={busy} onClick={() => save(true)}>Unhide page</button>)}
          <button class="adm-btn primary" disabled={busy} onClick={() => save()}>{busy ? 'Saving…' : isNew ? 'Create page' : 'Save & publish'}</button>
        </div>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      {!p.published && <p class="adm-msg error">This page is hidden. Visitors get a "not found" page.</p>}

      <div class="adm-card">
        <div class="adm-grid2">
          <label class="adm-field"><span>Title (browser tab)</span><input class="adm-input" value={p.title} onInput={(e) => set('title', e.currentTarget.value)} /></label>
          <label class="adm-field"><span>URL</span>
            {isNew
              ? <input class="adm-input" value={p.slug} placeholder={slugify(p.title)} onInput={(e) => set('slug', e.currentTarget.value)} />
              : <input class="adm-input" value={`/${p.slug}`} disabled />}
            <small class="adm-muted">lordbismark.me/{isNew ? slugify(p.slug || p.title) : p.slug}</small>
          </label>
        </div>

        <div class="adm-tabs" role="tablist">
          {([['visual', 'Visual'], ['html', 'HTML'], ['css', 'CSS'], ['js', 'Script'], ['settings', 'SEO & settings']] as const).map(([id, l]) => (
            <button role="tab" aria-selected={tab === id} onClick={() => switchTab(id)}>{l}</button>
          ))}
        </div>

        {tab === 'visual' && (
          <>
            <div class="adm-rte" role="toolbar" aria-label="Formatting">
              <button type="button" onClick={() => cmd('formatBlock', 'h2')} title="Heading">H2</button>
              <button type="button" onClick={() => cmd('formatBlock', 'h3')} title="Subheading">H3</button>
              <button type="button" onClick={() => cmd('formatBlock', 'p')} title="Paragraph">¶</button>
              <button type="button" onClick={() => cmd('bold')} title="Bold"><b>B</b></button>
              <button type="button" onClick={() => cmd('italic')} title="Italic"><i>I</i></button>
              <button type="button" onClick={() => cmd('insertUnorderedList')} title="Bullet list">• List</button>
              <button type="button" onClick={() => cmd('insertOrderedList')} title="Numbered list">1. List</button>
              <button type="button" onClick={addLink} title="Add link">Link</button>
              <button type="button" onClick={() => cmd('unlink')} title="Remove link">Unlink</button>
              <button type="button" onClick={addImage} title="Insert image">Image</button>
              <button type="button" onClick={() => cmd('undo')} title="Undo">↶</button>
              <button type="button" onClick={() => cmd('redo')} title="Redo">↷</button>
              <span class="adm-muted adm-small">Click any text on the page to edit it.</span>
            </div>
            <iframe ref={frame} class="adm-frame" title="Visual page editor" />
          </>
        )}
        {tab === 'html' && <textarea class="adm-input adm-code" aria-label="Page HTML" spellcheck={false} value={p.body_html} onInput={(e) => set('body_html', e.currentTarget.value)} />}
        {tab === 'css' && (
          <>
            <p class="adm-muted adm-small">Styles for this page only. The site's colours are available as variables, e.g. <code>var(--gold)</code>, <code>var(--surface)</code>.</p>
            <textarea class="adm-input adm-code" aria-label="Page CSS" spellcheck={false} value={p.page_css} onInput={(e) => set('page_css', e.currentTarget.value)} />
          </>
        )}
        {tab === 'js' && (
          <>
            <p class="adm-muted adm-small">Advanced: JavaScript that runs on this page (forms, accordions…). Leave as is unless you know what it does.</p>
            <textarea class="adm-input adm-code" aria-label="Page script" spellcheck={false} value={p.page_js} onInput={(e) => set('page_js', e.currentTarget.value)} />
          </>
        )}
        {tab === 'settings' && (
          <div style="max-width:640px">
            <label class="adm-field"><span>Search result description</span><textarea class="adm-input" rows={3} value={p.description} onInput={(e) => set('description', e.currentTarget.value)} /></label>
            <label class="adm-field"><span>Order (for sitemaps)</span><input class="adm-input" type="number" value={p.sort_order} onInput={(e) => set('sort_order', Number(e.currentTarget.value) || 0)} /></label>
            <label class="adm-field"><span>Page type</span>
              <select class="adm-input" value={p.og_type} onChange={(e) => set('og_type', e.currentTarget.value)}>
                <option value="website">Page</option><option value="article">Article</option><option value="profile">Profile</option>
              </select>
            </label>
            <label class="adm-check"><input type="checkbox" checked={p.noindex} onChange={(e) => set('noindex', e.currentTarget.checked)} /> Hide from search engines</label>
          </div>
        )}
      </div>
    </div>
  );
}
