import { useEffect, useState } from 'preact/hooks';
import { db } from './db';
import { publish } from './publish';
import { siteUrl } from './hosts';
import { Fields, type Field } from './fields';
import { pickMedia } from './Media';

interface Project {
  id?: string; title: string; category: string; description: string; tech: string[];
  url: string | null; link_label: string | null; sort_order: number; published: boolean;
  slug?: string | null; year?: string | null; role?: string | null; cover?: string | null; repo_url?: string | null;
  problem?: string | null; build?: string | null; learned?: string | null; screenshots?: string[] | null;
}

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const hasStory = (p: Project) => !!(p.problem?.trim() || p.build?.trim() || p.learned?.trim() || (p.screenshots ?? []).some(Boolean));
const md = 'A few short paragraphs. **bold**, lists (- item) and [links](https://…) work.';
/** The project's own page (/projects/<slug>). It appears once any of the story boxes is filled in. */
const storySchema: Field[] = [
  { k: 'problem', label: 'The problem: why did you make it?', type: 'textarea', rows: 4, help: md },
  { k: 'build', label: 'How you built it', type: 'textarea', rows: 5, help: 'Tools, decisions, the hard parts. ' + md },
  { k: 'learned', label: 'What you learned', type: 'textarea', rows: 4 },
  { k: 'cover', label: 'Cover picture', type: 'image', help: 'Shown at the top of the page and on the projects list. Blank = the first screenshot.' },
  { k: 'screenshots', label: 'Screenshots', type: 'images', help: 'Wide screenshots (about 1600×1000) look best.' },
  { k: 'year', label: 'Year', type: 'text', placeholder: '2026' },
  { k: 'role', label: 'Your role', type: 'text', placeholder: 'Design & code' },
  { k: 'repo_url', label: 'Source code link (optional)', type: 'url', placeholder: 'https://github.com/onebismark/…' },
  { k: 'slug', label: 'Page address', type: 'text', help: 'lordbismark.me/projects/… Blank = made from the title.' },
];
const blank = (order: number): Project => ({ title: '', category: 'Web & Browser Utilities', description: '', tech: [], url: '', link_label: '', sort_order: order, published: true });

export function Projects() {
  const [list, setList] = useState<Project[] | null>(null);
  const [edit, setEdit] = useState<Project | null>(null);
  const [techText, setTechText] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const { data } = await db()!.from('projects').select('*').order('sort_order');
    setList((data as Project[]) ?? []);
  }
  useEffect(() => { load(); }, []);

  function open(p: Project) { setEdit({ ...p }); setTechText(p.tech.join(', ')); setMsg(''); }

  async function save(e: Event) {
    e.preventDefault();
    if (!edit) return;
    const blank = (v?: string | null) => v?.trim() || null;
    const row = { ...edit, tech: techText.split(',').map((t) => t.trim()).filter(Boolean), url: blank(edit.url), link_label: blank(edit.link_label),
      slug: edit.slug?.trim() ? slugify(edit.slug) : null, year: blank(edit.year), role: blank(edit.role), cover: blank(edit.cover), repo_url: blank(edit.repo_url),
      problem: blank(edit.problem), build: blank(edit.build), learned: blank(edit.learned), screenshots: (edit.screenshots ?? []).filter(Boolean) };
    const { id, ...fields } = row;
    const { error } = id ? await db()!.from('projects').update(fields).eq('id', id) : await db()!.from('projects').insert(fields);
    if (error) { setMsg(error.message); return; }
    setEdit(null); load(); publish();
  }

  async function remove(p: Project) {
    if (!confirm(`Delete "${p.title}"?`)) return;
    await db()!.from('projects').delete().eq('id', p.id!);
    load();
  }

  async function move(i: number, dir: -1 | 1) {
    if (!list) return;
    const a = list[i], b = list[i + dir];
    if (!a || !b) return;
    await Promise.all([
      db()!.from('projects').update({ sort_order: b.sort_order }).eq('id', a.id!),
      db()!.from('projects').update({ sort_order: a.sort_order === b.sort_order ? a.sort_order + dir : a.sort_order }).eq('id', b.id!),
    ]);
    load();
  }

  const set = <K extends keyof Project>(k: K, v: Project[K]) => setEdit((o) => (o ? { ...o, [k]: v } : o));

  return (
    <>
      <div class="adm-toolbar">
        <p class="adm-muted">Shown on <a class="adm-link" href={siteUrl("/projects")} target="_blank" rel="noopener">/projects</a>, grouped by category, in this order. Open a project and fill in “Project page” to give it its own page with the story behind it.</p>
        <button class="adm-btn primary" onClick={() => open(blank((list?.length ?? 0) + 1))}>Add project</button>
      </div>

      {edit && (
        <form class="adm-card adm-form" onSubmit={save}>
          <h2>{edit.id ? 'Edit project' : 'New project'}</h2>
          <div class="adm-grid2">
            <label class="adm-field"><span>Title</span><input class="adm-input" required value={edit.title} onInput={(e) => set('title', e.currentTarget.value)} /></label>
            <label class="adm-field"><span>Category (section heading)</span><input class="adm-input" required list="proj-cats" value={edit.category} onInput={(e) => set('category', e.currentTarget.value)} /></label>
          </div>
          <datalist id="proj-cats">{[...new Set((list ?? []).map((p) => p.category))].map((c) => <option value={c} />)}</datalist>
          <label class="adm-field"><span>Description</span><textarea class="adm-input" rows={3} required value={edit.description} onInput={(e) => set('description', e.currentTarget.value)} /></label>
          <label class="adm-field"><span>Tech / tags (comma separated)</span><input class="adm-input" value={techText} onInput={(e) => setTechText(e.currentTarget.value)} placeholder="HTML5, CSS3, JavaScript" /></label>
          <div class="adm-grid2">
            <label class="adm-field"><span>Link URL</span><input class="adm-input" value={edit.url ?? ''} onInput={(e) => set('url', e.currentTarget.value)} placeholder="https://… or /tools" /></label>
            <label class="adm-field"><span>Link text</span><input class="adm-input" value={edit.link_label ?? ''} onInput={(e) => set('link_label', e.currentTarget.value)} placeholder="View project" /></label>
          </div>
          <details class="adm-group" open={hasStory(edit)}>
            <summary>Project page (the story behind it)</summary>
            <p class="adm-muted adm-small">
              Fill in any of these and the project gets its own page at{' '}
              <a class="adm-link" href={siteUrl(`/projects/${edit.slug?.trim() ? slugify(edit.slug) : slugify(edit.title || 'project')}`)} target="_blank" rel="noopener">/projects/{edit.slug?.trim() ? slugify(edit.slug) : slugify(edit.title || 'project')}</a>, linked from /projects and the homepage. Leave them empty to keep just the card.
            </p>
            <Fields schema={storySchema} value={edit as unknown as Record<string, any>} onChange={(v) => setEdit(v as unknown as Project)} pickImage={pickMedia} />
          </details>
          <label class="adm-check"><input type="checkbox" checked={edit.published} onChange={(e) => set('published', e.currentTarget.checked)} /> Show on the site</label>
          {msg && <p class="adm-msg error">{msg}</p>}
          <div class="adm-actions"><button class="adm-btn primary">Save</button><button type="button" class="adm-btn" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}

      {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? <div class="adm-card adm-empty"><p>No projects yet. The site shows its built-in list until you add some.</p></div> : (
        <ul class="adm-cards">
          {list.map((p, i) => (
            <li class="adm-card">
              <div class="adm-card-head">
                <div>
                  <span class="adm-muted adm-small">{p.category}</span>
                  <h3>{p.title} {!p.published && <span class="adm-pill draft">hidden</span>} {hasStory(p) && <span class="adm-pill">has page</span>}</h3>
                </div>
                <div class="adm-row-actions">
                  <button class="adm-btn sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button class="adm-btn sm" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
                  {hasStory(p) && p.published && <a class="adm-btn sm" href={siteUrl(`/projects/${p.slug?.trim() ? slugify(p.slug) : slugify(p.title)}`)} target="_blank" rel="noopener">View</a>}
                  <button class="adm-btn sm" onClick={() => open(p)}>Edit</button>
                  <button class="adm-btn sm danger" onClick={() => remove(p)}>Delete</button>
                </div>
              </div>
              <p class="adm-muted">{p.description}</p>
              <div class="adm-tags">{p.tech.map((t) => <span>{t}</span>)}</div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
