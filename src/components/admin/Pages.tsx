import { useEffect, useRef, useState } from 'preact/hooks';
import { db, slugify, fmtDate, friendlyError } from './db';
import { publish } from './publish';
import { pickMedia } from './Media';
import { showHistory, openPreview, clearDraft, LivePreview } from './extras';
import { useUnsaved } from './unsaved';
import { RestoreBanner } from './Restore';
import seedPages from '../../content/seed-pages.json';
import { siteUrl } from './hosts';
import { defaults } from '../../content/defaults';
import { MOVED_PATHS } from '../../lib/moved.mjs';

/** Old addresses that now forward to the Markmix Digital site: no switch, they're not on this site. */
const moved = (slug: string) => `/${slug}` in MOVED_PATHS;

interface Page {
  slug: string; title: string; description: string; noindex: boolean; og_type: string;
  body_html: string; page_css: string; page_js: string; published: boolean; sort_order: number; updated_at?: string;
}
type Row = Page & { state: 'default' | 'edited' | 'hidden' | 'new' };

const seeds = seedPages as Page[];
const RESERVED = ['', 'index', 'blog', 'tools', 'projects', 'api', 'dashboard', 'cms-dashboard', 'guest-admin', '404', 'photography', 'search', 'preview', 'rss.xml'];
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

export function Pages({ editId }: { editId?: string } = {}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState<{ page: Page; isNew: boolean; isSeed: boolean } | null>(null);
  const [q, setQ] = useState('');
  const [busySlug, setBusySlug] = useState('');
  const [note, setNote] = useState('');

  async function load() {
    const { data } = await db()!.from('pages').select('*');
    const saved = new Map(((data ?? []) as Page[]).map((p) => [p.slug, p]));
    const list: Row[] = seeds.map((s) => {
      const d = saved.get(s.slug);
      return d ? { ...d, state: d.published ? 'edited' : 'hidden' } : { ...s, state: 'default' };
    });
    for (const d of saved.values()) if (!seeds.some((s) => s.slug === d.slug)) list.push({ ...d, state: d.published ? 'new' : 'hidden' });
    const sorted = list.sort((a, b) => a.sort_order - b.sort_order || a.slug.localeCompare(b.slug));
    setRows(sorted);
    return sorted;
  }
  useEffect(() => {
    load().then((list) => {
      const r = editId && list.find((x) => x.slug === editId);
      if (r) setEditing({ page: r, isNew: false, isSeed: seeds.some((s) => s.slug === r.slug) });
    });
  }, [editId]);

  if (editing) return <PageEditor {...editing} onClose={() => { setEditing(null); load(); }} />;

  /** Switch a page on or off straight from the list (saves its Published setting). */
  async function toggle(r: Row, on: boolean) {
    setBusySlug(r.slug); setNote('');
    const { state: _s, updated_at: _u, ...row } = r;
    const { error } = await db()!.from('pages').upsert({ ...row, published: on });
    setBusySlug('');
    if (error) { setNote(friendlyError(error.message)); return; }
    setNote(`/${r.slug} is now ${on ? 'on' : 'off'}. ${await publish([`/${r.slug}`, '/sitemap.xml', '/'])}`);
    load();
  }

  const shown = (rows ?? []).filter((r) => !q || `${r.slug} ${r.title}`.toLowerCase().includes(q.toLowerCase()));
  const label = { default: 'original', edited: 'edited', hidden: 'hidden', new: 'new page' } as const;

  return (
    <>
      <div class="adm-toolbar">
        <input class="adm-input adm-search" type="search" placeholder="Search pages…" aria-label="Search pages" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <button class="adm-btn primary" onClick={() => setEditing({ page: newPage(), isNew: true, isSeed: false })}>New page</button>
      </div>
      <Sections />
      <h3 style="margin:0 0 .75rem">Pages you edit here</h3>
      {note && <p class="adm-msg ok" role="status">{note}</p>}
      {rows === null ? <p class="adm-muted">Loading…</p> : (
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Page</th><th>On</th><th>Status</th><th>Updated</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr>
                  <td>
                    <button class="adm-linkish" onClick={() => setEditing({ page: r, isNew: false, isSeed: seeds.some((s) => s.slug === r.slug) })}>{r.title.split(' — ')[0]}</button>
                    <div class="adm-muted adm-small">/{r.slug}{r.noindex ? ' · hidden from search' : ''}</div>
                  </td>
                  <td>{moved(r.slug) ? <span class="adm-muted adm-small">Goes to Markmix</span> : <label class="adm-onoff"><input type="checkbox" checked={r.state !== 'hidden'} disabled={busySlug === r.slug} aria-label={`/${r.slug} on`} onChange={(e) => toggle(r, e.currentTarget.checked)} /><span>{r.state === 'hidden' ? 'Off' : 'On'}</span></label>}</td>
                  <td><span class={`adm-pill ${r.state === 'hidden' ? 'rejected' : r.state === 'default' ? '' : 'published'}`}>{label[r.state]}</span></td>
                  <td class="adm-small">{r.updated_at ? fmtDate(r.updated_at) : '—'}</td>
                  <td class="adm-row-actions">
                    {r.state !== 'hidden' && <a class="adm-btn sm" href={siteUrl(`/${r.slug}`)} target="_blank" rel="noopener">View</a>}
                    <button class="adm-btn sm" onClick={() => setEditing({ page: r, isNew: false, isSeed: seeds.some((s) => s.slug === r.slug) })}>Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p class="adm-muted adm-small" style="margin-top:1rem">A page that's off answers “not found”, drops out of the sitemap, and links to it disappear from the menu, footer and homepage. Switch it back on any time.</p>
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
      const copy = main.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[contenteditable], [data-lb-selected]').forEach((el) => { el.removeAttribute('contenteditable'); el.removeAttribute('data-lb-selected'); });
      return copy.innerHTML.trim();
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
      <style>html,body{min-height:100%} body{display:block} main{outline:none;min-height:60vh;padding-bottom:3rem} main *:hover{outline:1px dashed color-mix(in srgb, var(--gold) 50%, transparent);outline-offset:2px} [data-lb-selected]{outline:2px solid var(--gold)!important;outline-offset:3px} img:not([alt]),img[alt=""]{outline:3px dashed #f87171!important}</style></head>
      <body><main id="main" class="site-main" contenteditable="true" spellcheck="true">${p.body_html}</main></body></html>`;
    const f = frame.current;
    f.onload = () => {
      const d = f.contentDocument;
      if (!d) return;
      // Ctrl/⌘+S inside the visual editor saves too
      d.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true })); }
      });
      d.addEventListener('click', (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('a')) e.preventDefault(); // edit links instead of following them
        selectBlock(t.closest<HTMLElement>(BLOCKS));
      });
      scanAlt();
    };
  }, [tab, p.page_css]);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [missingAlt, setMissingAlt] = useState(0);
  const savedRange = useRef<Range | null>(null);
  const block = useRef<HTMLElement | null>(null);
  const BLOCKS = 'section, article, figure, blockquote, li, p, h1, h2, h3, h4, ul, ol, table, img, .card, [class*="-card"], [class*="-item"]';

  const doc = () => frame.current?.contentDocument ?? null;
  const cmd = (name: string, arg?: string) => {
    const d = doc();
    if (!d) return;
    d.querySelector('main')?.focus();
    if (savedRange.current) { const sel = d.getSelection(); sel?.removeAllRanges(); sel?.addRange(savedRange.current); }
    d.execCommand(name, false, arg);
    scanAlt();
  };
  const scanAlt = () => setMissingAlt(doc()?.querySelectorAll('main img:not([alt]), main img[alt=""]').length ?? 0);
  const openLink = () => {
    const sel = doc()?.getSelection();
    savedRange.current = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    const a = sel?.anchorNode?.parentElement?.closest('a');
    setLinkUrl(a?.getAttribute('href') ?? '');
    setLinkOpen(true);
  };
  const applyLink = () => {
    const url = linkUrl.trim();
    if (!url) cmd('unlink'); else cmd('createLink', /^(https?:|mailto:|\/|#)/i.test(url) ? url : `https://${url}`);
    setLinkOpen(false);
  };
  const addImage = () => {
    const sel = doc()?.getSelection();
    savedRange.current = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    pickMedia((url) => {
      const alt = (prompt('Describe the image for screen readers and Google (alt text):', '') ?? '').replace(/"/g, '&quot;');
      cmd('insertHTML', `<img src="${url}" alt="${alt}" loading="lazy" style="max-width:100%;border-radius:12px">`);
    });
  };
  const fixAlt = () => {
    doc()?.querySelectorAll<HTMLImageElement>('main img:not([alt]), main img[alt=""]').forEach((img) => {
      img.scrollIntoView({ block: 'center' });
      const alt = prompt(`Describe this image (alt text):\n${img.src.split('/').pop()}`, '');
      if (alt !== null) img.setAttribute('alt', alt.trim());
    });
    scanAlt();
  };
  // Block tools: act on the paragraph / card / section that was last clicked.
  const selectBlock = (el: HTMLElement | null) => {
    block.current?.removeAttribute('data-lb-selected');
    block.current = el;
    el?.setAttribute('data-lb-selected', '');
  };
  const blockAction = (act: 'up' | 'down' | 'dup' | 'del') => {
    const el = block.current;
    if (!el || !el.parentElement || el.tagName === 'MAIN') return;
    if (act === 'up' && el.previousElementSibling) el.parentElement.insertBefore(el, el.previousElementSibling);
    if (act === 'down' && el.nextElementSibling) el.parentElement.insertBefore(el.nextElementSibling, el);
    if (act === 'dup') { const c = el.cloneNode(true) as HTMLElement; c.removeAttribute('data-lb-selected'); el.after(c); }
    if (act === 'del' && confirm('Delete this block?')) { el.remove(); selectBlock(null); }
    el.scrollIntoView({ block: 'nearest' });
    scanAlt();
  };

  const dirty = () => JSON.stringify(current()) !== savedJson;
  // The visual editor lives in an iframe, so check for changes on a short timer.
  const [isDirty, setIsDirty] = useState(false);
  const [live, setLive] = useState(false);
  const [liveVal, setLiveVal] = useState<ReturnType<typeof current> | null>(null);
  useEffect(() => { const t = setInterval(() => { setIsDirty(dirty()); if (live) { const d = current(); setLiveVal((v) => (JSON.stringify(v) === JSON.stringify(d) ? v : d)); } }, live ? 1200 : 2000); return () => clearInterval(t); });
  const draftKey = `page:${isNew ? 'new' : page.slug}`;
  useUnsaved(draftKey, isDirty, current);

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
    setP(row as Page); setSavedJson(JSON.stringify(row)); setIsDirty(false);
    void clearDraft(`page:${slug}`);
    setMsg({ kind: 'ok', text: `${published ? '' : 'Page hidden. '}${await publish(published ? [`/${slug}`] : [])}` });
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
    <div class={`adm-editor${live ? ' adm-live-pad' : ''}`}>
      {live && liveVal && <LivePreview float draftKey={`page:${isNew ? slugify(liveVal.slug || liveVal.title) || 'new' : page.slug}`} value={liveVal} path={isNew ? slugify(liveVal.slug || liveVal.title) || 'new' : page.slug} onClose={() => setLive(false)} />}
      <div class="adm-toolbar adm-sticky">
        <button class="adm-btn" onClick={() => { if (!dirty() || confirm('Leave without saving your changes?')) onClose(); }}>← All pages</button>
        <div class="adm-actions">
          {!isNew && p.published && <a class="adm-btn" href={siteUrl(`/${p.slug}`)} target="_blank" rel="noopener">View ↗</a>}
          <button class="adm-btn" aria-pressed={live} title="See your changes beside the editor as you type" onClick={() => { setLiveVal(current()); setLive(!live); }}>{live ? 'Hide preview' : 'Live preview'}</button>
          <button class="adm-btn" title="See your unsaved changes in a new tab" onClick={() => { const d = current(); const slug = isNew ? slugify(d.slug || d.title) : d.slug; openPreview(`page:${slug}`, d, slug); }}>Preview ↗</button>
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
          <button class="adm-btn primary" data-save disabled={busy} onClick={() => save()}>{busy ? 'Saving…' : isNew ? 'Create page' : 'Save & publish'}</button>
        </div>
      </div>
      <RestoreBanner storageKey={draftKey} savedAt={page.updated_at} current={page} onRestore={(v: Page) => { setP({ ...v, slug: isNew ? v.slug : page.slug }); if (tab === 'visual') { setTab('html'); setTimeout(() => setTab('visual'), 0); } }} />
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
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={openLink} title="Add, edit or remove a link">Link</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={addImage} title="Insert image">Image</button>
              <span class="adm-rte-sep" aria-hidden="true" />
              <button type="button" onClick={() => blockAction('up')} title="Move the selected block up">Block ↑</button>
              <button type="button" onClick={() => blockAction('down')} title="Move the selected block down">Block ↓</button>
              <button type="button" onClick={() => blockAction('dup')} title="Duplicate the selected block">Duplicate</button>
              <button type="button" onClick={() => blockAction('del')} title="Delete the selected block">Delete block</button>
              <button type="button" onClick={() => cmd('undo')} title="Undo">↶</button>
              <button type="button" onClick={() => cmd('redo')} title="Redo">↷</button>
              <span class="adm-muted adm-small">Click text to edit it. Click a paragraph, card or section to select it for the block tools.</span>
            </div>
            {linkOpen && (
              <div class="adm-linkbar">
                <input class="adm-input" type="url" placeholder="https://… or /page (blank removes the link)" value={linkUrl} autoFocus
                  onInput={(e) => setLinkUrl(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } if (e.key === 'Escape') setLinkOpen(false); }} />
                <button type="button" class="adm-btn sm primary" onClick={applyLink}>Apply</button>
                <button type="button" class="adm-btn sm" onClick={() => setLinkOpen(false)}>Cancel</button>
              </div>
            )}
            {missingAlt > 0 && (
              <p class="adm-msg warn adm-inline-msg">⚠ {missingAlt} image{missingAlt === 1 ? ' has' : 's have'} no description (alt text), outlined in red. <button type="button" class="adm-btn sm" onClick={fixAlt}>Add descriptions</button></p>
            )}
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

/** On/off switches for the built-in sections (they have their own pages in the dashboard menu). */
const SECTIONS: { id: string; label: string; path: string; key: 'site' | 'cv' | 'til' | 'links'; read: (v: any) => boolean; write: (v: any, on: boolean) => any }[] = [
  { id: 'blog', label: 'Blog', path: '/blog', key: 'site', read: (v) => v?.pages?.blog !== false, write: (v, on) => ({ ...v, pages: { ...defaults.site.pages, ...(v?.pages ?? {}), blog: on } }) },
  { id: 'projects', label: 'Projects', path: '/projects', key: 'site', read: (v) => v?.pages?.projects !== false, write: (v, on) => ({ ...v, pages: { ...defaults.site.pages, ...(v?.pages ?? {}), projects: on } }) },
  { id: 'photography', label: 'Photography', path: '/photography', key: 'site', read: (v) => v?.pages?.photography !== false, write: (v, on) => ({ ...v, pages: { ...defaults.site.pages, ...(v?.pages ?? {}), photography: on } }) },
  { id: 'cv', label: 'CV (all three)', path: '/cv', key: 'cv', read: (v) => v?.enabled !== false, write: (v, on) => ({ ...v, enabled: on }) },
  { id: 'til', label: 'Learning log', path: '/til', key: 'til', read: (v) => v?.show !== false, write: (v, on) => ({ ...v, show: on }) },
  { id: 'links', label: 'Links', path: '/links', key: 'links', read: (v) => v?.show !== false, write: (v, on) => ({ ...v, show: on }) },
  { id: 'search', label: 'Search', path: '/search', key: 'site', read: (v) => v?.pages?.search !== false, write: (v, on) => ({ ...v, pages: { ...defaults.site.pages, ...(v?.pages ?? {}), search: on } }) },
];

function Sections() {
  const [vals, setVals] = useState<Record<string, any> | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  async function load() {
    const { data } = await db()!.from('settings').select('key,value').in('key', ['site', 'cv', 'til', 'links']);
    setVals(Object.fromEntries(((data ?? []) as { key: string; value: any }[]).map((r) => [r.key, r.value ?? {}])));
  }
  useEffect(() => { load(); }, []);
  async function toggle(sec: (typeof SECTIONS)[number], on: boolean) {
    setBusy(sec.id); setMsg('');
    // Read the latest saved value first, so nothing else in those settings is overwritten.
    const { data } = await db()!.from('settings').select('value').eq('key', sec.key).maybeSingle();
    const value = sec.write((data?.value as any) ?? {}, on);
    const { error } = await db()!.from('settings').upsert({ key: sec.key, value });
    setBusy('');
    if (error) { setMsg(friendlyError(error.message)); return; }
    setMsg(`${sec.label} is now ${on ? 'on' : 'off'}. ${await publish([sec.path, '/sitemap.xml', '/'])}`);
    load();
  }
  return (
    <section class="adm-card" aria-labelledby="sections-title" style="margin-bottom:1.5rem">
      <h3 id="sections-title" style="margin:0 0 .9rem">Built-in sections</h3>
      {vals === null ? <p class="adm-muted">Loading…</p> : (
        <ul class="adm-sections">
          {SECTIONS.map((sec) => {
            const on = sec.read(vals[sec.key]);
            return (
              <li>
                <label class="adm-onoff">
                  <input type="checkbox" checked={on} disabled={busy === sec.id} onChange={(e) => toggle(sec, e.currentTarget.checked)} />
                  <span><strong>{sec.label}</strong> <span class="adm-muted adm-small">{sec.path}</span></span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {msg && <p class="adm-msg ok" role="status">{msg}</p>}
    </section>
  );
}
