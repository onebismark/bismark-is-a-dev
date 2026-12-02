import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { db } from './db';
import type { Nav, Section } from './AdminApp';

export interface PaletteAction { label: string; hint?: string; run: () => void }
interface Item { group: string; label: string; detail?: string; run: () => void }

/** Ctrl/⌘ + K: jump to any section, run an action, or search everything in the dashboard. */
export default function CommandPalette({ sections, actions, nav, onClose }: { sections: { id: Section; label: string; group?: string }[]; actions: PaletteAction[]; nav: Nav; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Item[]>([]);
  const [searching, setSearching] = useState(false);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => { input.current?.focus(); }, []);

  // search the database (debounced)
  useEffect(() => {
    const term = q.trim().replace(/[,()*%\\"'`]/g, ' ').replace(/\s+/g, ' ').slice(0, 60);
    if (term.length < 2) { setFound([]); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(() => searchAll(term, nav, onClose).then((r) => { setFound(r); setSearching(false); }), 220);
    return () => clearTimeout(t);
  }, [q]);

  const items = useMemo<Item[]>(() => {
    const ql = q.trim().toLowerCase();
    const match = (s: string) => !ql || s.toLowerCase().includes(ql);
    const go = sections.filter((s) => match(`${s.label} ${s.group ?? ''}`)).map((s) => ({ group: 'Go to', label: s.label, detail: s.group, run: () => { nav.go(s.id); onClose(); } }));
    const acts = actions.filter((a) => match(a.label)).map((a) => ({ group: 'Actions', label: a.label, detail: a.hint, run: () => { onClose(); a.run(); } }));
    return [...go, ...acts, ...found];
  }, [q, found]);

  useEffect(() => { setSel(0); }, [q, found.length]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [sel]);

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((i) => Math.min(items.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); items[sel]?.run(); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  }

  let lastGroup = '';
  return (
    <div class="adm-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="adm-palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <input ref={input} class="adm-palette-input" type="search" placeholder="Search posts, pages, messages… or jump to a section" aria-label="Search the dashboard"
          aria-controls="adm-palette-list" aria-activedescendant={items[sel] ? `pal-${sel}` : undefined}
          value={q} onInput={(e) => setQ(e.currentTarget.value)} onKeyDown={onKey} />
        <ul id="adm-palette-list" ref={list} class="adm-palette-list" role="listbox">
          {items.map((it, i) => {
            const head = it.group !== lastGroup ? (lastGroup = it.group) : null;
            return (
              <>
                {head && <li class="adm-palette-group" role="presentation">{head}</li>}
                <li id={`pal-${i}`} role="option" aria-selected={i === sel} class={i === sel ? 'sel' : ''} onMouseMove={() => setSel(i)} onClick={it.run}>
                  <span>{it.label}</span>{it.detail && <small class="adm-muted">{it.detail}</small>}
                </li>
              </>
            );
          })}
          {searching && <li class="adm-palette-group" role="presentation">Searching…</li>}
          {!searching && q.trim().length >= 2 && items.length === 0 && <li class="adm-palette-empty">Nothing found for “{q}”.</li>}
        </ul>
        <p class="adm-palette-foot"><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close · <kbd>?</kbd> all shortcuts</p>
      </div>
    </div>
  );
}

const snippet = (text: string | null | undefined, term: string) => {
  const t = (text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const i = t.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return t.slice(0, 70);
  const start = Math.max(0, i - 25);
  return `${start ? '…' : ''}${t.slice(start, i + term.length + 40)}…`;
};

/** Search every table the dashboard manages, in parallel. */
async function searchAll(term: string, nav: Nav, close: () => void): Promise<Item[]> {
  const c = db()!;
  const like = `*${term}*`;
  const open = (s: Section, opts?: Parameters<Nav['go']>[1]) => () => { nav.go(s, opts); close(); };
  const [posts, pages, messages, comments, guest, projects, albums, subs, seeds] = await Promise.all([
    c.from('posts').select('id,title,slug,status,excerpt,content').or(`title.ilike.${like},slug.ilike.${like},excerpt.ilike.${like},content.ilike.${like}`).limit(6),
    c.from('pages').select('slug,title,body_html').or(`title.ilike.${like},slug.ilike.${like},body_html.ilike.${like}`).limit(6),
    c.from('messages').select('id,name,email,subject,message').or(`name.ilike.${like},email.ilike.${like},subject.ilike.${like},message.ilike.${like}`).order('created_at', { ascending: false }).limit(5),
    c.from('comments').select('id,name,body,post_slug').or(`name.ilike.${like},body.ilike.${like}`).order('created_at', { ascending: false }).limit(5),
    c.from('guest_submissions').select('id,title,full_name').or(`title.ilike.${like},full_name.ilike.${like},content.ilike.${like}`).limit(4),
    c.from('projects').select('id,title,description').or(`title.ilike.${like},description.ilike.${like}`).limit(4),
    c.from('albums').select('id,title,slug').or(`title.ilike.${like},description.ilike.${like}`).limit(4),
    c.from('subscribers').select('id,email').ilike('email', like).limit(4),
    import('../../content/seed-pages.json').then((m) => (m.default as { slug: string; title: string }[])),
  ]);
  const out: Item[] = [];
  for (const p of posts.data ?? []) out.push({ group: 'Blog posts', label: p.title, detail: `${p.status} · ${snippet(p.excerpt || p.content, term)}`, run: open('posts', { editId: p.id }) });
  const pageRows = [...(pages.data ?? [])];
  for (const s of seeds) if (`${s.title} ${s.slug}`.toLowerCase().includes(term.toLowerCase()) && !pageRows.some((r) => r.slug === s.slug)) pageRows.push({ slug: s.slug, title: s.title, body_html: '' });
  for (const p of pageRows.slice(0, 6)) out.push({ group: 'Pages', label: p.title.split(' — ')[0], detail: `/${p.slug}`, run: open('pages', { editId: p.slug }) });
  for (const m of messages.data ?? []) out.push({ group: 'Messages', label: `${m.name}${m.subject ? ` — ${m.subject}` : ''}`, detail: snippet(m.message, term), run: open('messages', { editId: m.id }) });
  for (const cm of comments.data ?? []) out.push({ group: 'Comments', label: cm.name, detail: snippet(cm.body, term), run: open('comments') });
  for (const g of guest.data ?? []) out.push({ group: 'Guest posts', label: g.title, detail: g.full_name, run: open('guest') });
  for (const p of projects.data ?? []) out.push({ group: 'Projects', label: p.title, detail: snippet(p.description, term), run: open('projects') });
  for (const a of albums.data ?? []) out.push({ group: 'Photography', label: a.title, detail: `/photography/${a.slug}`, run: open('photography') });
  for (const s of subs.data ?? []) out.push({ group: 'Subscribers', label: s.email, run: open('subscribers') });
  return out;
}
