import { useEffect, useMemo, useState } from 'preact/hooks';
import { db, friendlyError } from './db';
import { Fields, type Field } from './fields';
import { defaults, type ShareContent, type ShareOverride } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import { sharePath, ogImagePath, isImageUrl, showPicture, SHARE_LIMITS } from '../../lib/share';
import { publish } from './publish';
import { pickMedia } from './Media';
import { showHistory } from './extras';
import { useUnsaved } from './unsaved';
import { siteUrl } from './hosts';

/** What apps show right now for one address (read from the live page). */
interface Live { path: string; status: number; redirect?: string; title?: string; ogTitle?: string; description?: string; image?: string; autoImage?: string; imageAlt?: string; siteName?: string; robots?: string; error?: string }

const SITE = 'https://lordbismark.me';
const blank = (path: string): ShareOverride => ({ path, title: '', description: '', image: '', imageAlt: '', kicker: '', picture: '', photo: '' });
const hasWords = (o: Partial<ShareOverride>) => ['title', 'description', 'image', 'imageAlt', 'kicker', 'picture', 'photo'].some((k) => String((o as any)[k] ?? '').trim());

async function authed(url: string) {
  const { data } = await db()!.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
  return body;
}

const styleSchema: Field[] = [
  { k: 'pictures', label: 'Pictures in link previews', type: 'select', options: [['on', 'Every page shows its card (recommended)'], ['off', 'Text only: no picture, unless a page turns its own on']], help: 'Text only shows just the title, the short text and the address, and checkers like LinkedIn\'s report "no image". Any page can still choose its own setting under "Every page".' },
  { k: 'siteName', label: 'Site name in previews', type: 'text', placeholder: 'Lord Bismark', help: 'Shown above the title on Facebook and LinkedIn. Blank = Site → Site title.' },
  { k: 'defaultImage', label: 'One picture for every page (optional)', type: 'image', help: 'Used by every page that has no picture of its own. Blank = each page gets its own made-for-you image with its title (recommended). Best size 1200×630.' },
  { k: 'card', label: 'Made-for-you images', type: 'group', open: true, help: 'The picture made for each page: your logo, the page title and your photo.', fields: [
    { k: 'showPhoto', label: 'Show your photo on the cards', type: 'bool', help: 'Off: just your logo badge and the page title. Turn it on for every card here, or for one page under "Every page".' },
    { k: 'photo', label: 'Photo', type: 'image', help: 'Blank = your profile picture (Site → Profile picture).' },
    { k: 'showBadge', label: 'Show the small round badge by your name (top left)', type: 'bool' },
    { k: 'badge', label: 'Badge picture', type: 'image', help: 'Blank = your brand mark (Site & navigation).' },
    { k: 'background', label: 'Background picture (optional)', type: 'image', help: 'Darkened automatically so the words stay readable. Blank = plain dark background.' },
    { k: 'accent', label: 'Accent colour', type: 'color', help: 'Label, ring around your photo and the second word of your name. Blank = your site colour.' },
    { k: 'footerLeft', label: 'Bottom left text', type: 'text', placeholder: 'lordbismark.me' },
    { k: 'footerRight', label: 'Bottom right text', type: 'text', placeholder: 'Lord Bismark', help: 'Blank = your footer name.' },
  ] },
];

/** Dashboard → Share previews: the words and picture apps show when any page is shared. */
export function SharePreviews() {
  const base = defaults.share;
  const [value, setValue] = useState<ShareContent | null>(null);
  const [saved, setSaved] = useState('');
  const [paths, setPaths] = useState<string[]>([]);
  const [listErr, setListErr] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'pages' | 'look'>('pages');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    db()!.from('settings').select('value').eq('key', 'share').maybeSingle().then(({ data, error }) => {
      if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
      const v = merge(base, data?.value ?? {}) as ShareContent;
      setValue(v); setSaved(JSON.stringify(v));
    });
    authed('/api/share-meta').then((b) => setPaths(b.paths ?? [])).catch((e) => setListErr(e.message));
  }, []);

  const dirty = value !== null && JSON.stringify(value) !== saved;
  useUnsaved('settings:share', dirty, () => value);

  const all = useMemo(() => {
    const custom = (value?.pages ?? []).map((o) => sharePath(o.path)).filter(Boolean);
    return [...new Set([...paths, ...custom])].sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
  }, [paths, value?.pages]);
  const shown = all.filter((p) => !q.trim() || p.toLowerCase().includes(q.trim().toLowerCase()));
  const customised = new Set((value?.pages ?? []).filter(hasWords).map((o) => sharePath(o.path).toLowerCase()));

  function overrideFor(path: string): ShareOverride {
    return value?.pages.find((o) => sharePath(o.path).toLowerCase() === path.toLowerCase()) ?? blank(path);
  }
  function setOverride(path: string, next: ShareOverride | null) {
    if (!value) return;
    const rest = value.pages.filter((o) => sharePath(o.path).toLowerCase() !== path.toLowerCase());
    setValue({ ...value, pages: next && hasWords(next) ? [...rest, { ...next, path }] : rest });
  }

  async function save() {
    if (!value) return;
    const clean: ShareContent = { ...value, pages: value.pages.filter(hasWords).map((o) => ({ ...o, path: sharePath(o.path) })) };
    setBusy(true); setMsg(null);
    const { error } = await db()!.from('settings').upsert({ key: 'share', value: clean });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setValue(clean); setSaved(JSON.stringify(clean));
    setMsg({ kind: 'ok', text: `${await publish()} Apps that already showed a preview may keep the old one for a while: use "Refresh on Facebook / LinkedIn" to update it there.` });
  }

  if (!value) return <p class="adm-muted">Loading…</p>;

  return (
    <div class="adm-settings">
      <div class="adm-toolbar adm-sticky">
        <p class="adm-muted adm-small">What WhatsApp, Blacksky, X, LinkedIn, Facebook, Telegram and Slack show when someone shares a page: the title, the short text and the picture. Leave a box blank to keep the automatic one.</p>
        <div class="adm-actions">
          <button class="adm-btn" onClick={() => showHistory('settings', 'share', 'Share previews', (d) => {
            setValue(merge(base, d.value ?? {}) as ShareContent);
            setMsg({ kind: 'ok', text: 'Older version loaded. Review it, then click Save & publish to make it live.' });
          })}>History</button>
          <button class="adm-btn primary" data-save disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : dirty ? 'Save & publish' : 'Saved'}</button>
        </div>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}

      <div class="adm-subtabs" role="tablist">
        <button role="tab" aria-selected={tab === 'pages'} onClick={() => setTab('pages')}>Every page ({all.length})</button>
        <button role="tab" aria-selected={tab === 'look'} onClick={() => setTab('look')}>Look of the images</button>
      </div>

      {tab === 'look' && (
        <div class="adm-card">
          <StyleSample value={value} dirty={JSON.stringify(value.card) !== JSON.stringify((JSON.parse(saved) as ShareContent).card)} />
          <Fields schema={styleSchema} value={value as any} onChange={(v) => setValue(v as ShareContent)} pickImage={pickMedia} />
        </div>
      )}

      {tab === 'pages' && (
        <div class="adm-card">
          <div class="adm-share-search">
            <input class="adm-input" type="search" placeholder="Find a page, e.g. /blog or links" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
            <AddAddress onAdd={(p) => { setOpen(p); setQ(''); if (!all.includes(p)) setOverride(p, null); setPaths((x) => (x.includes(p) ? x : [...x, p])); }} />
          </div>
          {listErr && <p class="adm-msg error">Couldn't load the list of pages: {listErr}</p>}
          {!paths.length && !listErr && <p class="adm-muted">Loading pages…</p>}
          <ul class="adm-share-list">
            {shown.map((p) => (
              <li key={p} class={open === p ? 'open' : ''}>
                <button type="button" class="adm-share-row" aria-expanded={open === p} onClick={() => setOpen(open === p ? null : p)}>
                  <span aria-hidden="true">{open === p ? '▾' : '▸'}</span>
                  <code>{p}</code>
                  {customised.has(p.toLowerCase()) && <span class="adm-pill">Your words</span>}
                  {showPicture(value, overrideFor(p)) && <span class="adm-pill">Picture</span>}
                </button>
                {open === p && <PageEditor path={p} value={overrideFor(p)} onChange={(o) => setOverride(p, o)} share={value} />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function AddAddress({ onAdd }: { onAdd: (path: string) => void }) {
  const [v, setV] = useState('');
  const add = () => { const p = sharePath(v); if (v.trim() && /^\/[\w\-/.~%]*$/.test(p)) { onAdd(p); setV(''); } };
  return (
    <span class="adm-share-add">
      <input class="adm-input" type="text" placeholder="Another address, e.g. /cv/work" value={v} onInput={(e) => setV(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      <button type="button" class="adm-btn sm" onClick={add}>Add</button>
    </span>
  );
}

/** Title and label the page's made-for-you image uses now (read from its address). */
function autoFromImage(image?: string) {
  try {
    const u = new URL(image || '', SITE);
    if (u.pathname !== '/api/og') return null;
    return { title: u.searchParams.get('title') || '', kicker: u.searchParams.get('kicker') || '' };
  } catch { return null; }
}

function Count({ n, max }: { n: number; max: number }) {
  return <small class={`adm-count${n > max ? ' over' : ''}`}>{n}/{max}{n > max ? ' — will be shortened' : ''}</small>;
}

function PageEditor({ path, value, onChange, share }: { path: string; value: ShareOverride; onChange: (o: ShareOverride) => void; share: ShareContent }) {
  const [live, setLive] = useState<Live | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    setLive(null);
    authed(`/api/share-meta?path=${encodeURIComponent(path)}`).then(setLive).catch((e) => setLive({ path, status: 0, error: e.message }));
  }, [path, n]);

  const set = (k: keyof ShareOverride, v: string) => onChange({ ...value, [k]: v });
  // The made-for-you image is redrawn a moment after you stop typing, not on every key.
  const [typed, setTyped] = useState({ title: value.title, kicker: value.kicker });
  useEffect(() => { const t = setTimeout(() => setTyped({ title: value.title, kicker: value.kicker }), 600); return () => clearTimeout(t); }, [value.title, value.kicker]);
  // The picture the page uses (or would use, while it's text only).
  const liveImage = live?.autoImage || live?.image || '';
  const auto = autoFromImage(liveImage);
  // What the preview will look like with the words typed here (before saving).
  const title = value.title.trim() || live?.ogTitle || '';
  const description = value.description.trim() || live?.description || '';
  const image = isImageUrl(value.image)
    ? value.image.trim()
    : auto || !liveImage
      ? ogImagePath(typed.title.trim() || auto?.title || live?.ogTitle || '', typed.kicker.trim() || auto?.kicker || '', live ? 'p' : '', value.photo || '')
      : liveImage;
  const url = `${SITE}${path === '/' ? '/' : path}`;
  const own = isImageUrl(value.image);
  const on = showPicture(share, value);
  const siteOn = share.pictures === 'on';

  return (
    <div class="adm-share-edit">
      <div class="adm-share-cols">
        <div>
          {live?.error && <p class="adm-msg error">Couldn't read the page: {live.error}</p>}
          {live && live.status >= 300 && live.status < 400 && <p class="adm-msg warn">This address forwards to {live.redirect || 'another page'}, so apps show that page's preview instead.</p>}
          {live && live.status === 404 && <p class="adm-msg warn">This address shows "not found" right now.</p>}
          {live?.robots?.includes('noindex') && <p class="adm-muted adm-small">This page is hidden from search engines, but its preview still shows when someone shares it.</p>}
          <label class="adm-field"><span>Title</span>
            <input class="adm-input" type="text" value={value.title} placeholder={live?.ogTitle || 'Automatic'} onInput={(e) => set('title', e.currentTarget.value)} />
            <Count n={title.length} max={SHARE_LIMITS.title} />
          </label>
          <label class="adm-field"><span>Short text under the title</span>
            <textarea class="adm-input" rows={3} value={value.description} placeholder={live?.description || 'Automatic'} onInput={(e) => set('description', e.currentTarget.value)} />
            <Count n={description.length} max={SHARE_LIMITS.description} />
          </label>
          <div class="adm-field"><span>Picture in this preview</span>
            <div class="adm-seg" role="group" aria-label="Picture in this preview">
              <button type="button" aria-pressed={!value.picture} onClick={() => set('picture', '')}>Site setting ({siteOn ? 'picture' : 'text only'})</button>
              <button type="button" aria-pressed={value.picture === 'on'} onClick={() => set('picture', 'on')}>Show a picture</button>
              <button type="button" aria-pressed={value.picture === 'off'} onClick={() => set('picture', 'off')}>Text only</button>
            </div>
            {!on && <small class="adm-muted">This preview shows the title, the short text and the address, with no picture. {value.picture === 'off' ? 'Choose "Show a picture" to add one.' : 'Choose "Show a picture", or pick one below, to add one.'}</small>}
          </div>
          {value.picture !== 'off' && <div class="adm-field"><span>Picture</span>
            <div class="adm-image-field">
              {own ? <img src={value.image} alt="" /> : <div class="adm-image-ph">Auto</div>}
              <input class="adm-input" type="text" value={value.image} placeholder="Blank = automatic (best size 1200×630)" onInput={(e) => set('image', e.currentTarget.value)} />
              <button type="button" class="adm-btn sm" onClick={() => pickMedia((u) => onChange({ ...value, image: u, picture: value.picture === 'off' ? '' : value.picture }))}>Choose…</button>
              {value.image && <button type="button" class="adm-btn sm" onClick={() => set('image', '')}>Use automatic</button>}
            </div>
            <small class="adm-muted">{own ? 'Your picture is shown. Wide pictures (1200×630) look best everywhere.' : !on ? 'Choosing a picture here also turns the picture on for this page.' : auto || !liveImage ? 'Automatic: a made-for-you image with the title. Its look is set under "Look of the images".' : share.defaultImage ? 'Automatic: your picture for every page.' : 'Automatic: the page\'s own picture (cover photo).'}</small>
          </div>}
          {on && !own && (auto || !liveImage) && (
            <div class="adm-field"><span>Your photo on this card</span>
              <div class="adm-seg" role="group" aria-label="Your photo on this card">
                <button type="button" aria-pressed={!value.photo} onClick={() => set('photo', '')}>Site setting ({share.card.showPhoto ? 'shown' : 'hidden'})</button>
                <button type="button" aria-pressed={value.photo === 'on'} onClick={() => set('photo', 'on')}>Show my photo</button>
                <button type="button" aria-pressed={value.photo === 'off'} onClick={() => set('photo', 'off')}>Hide it</button>
              </div>
              <small class="adm-muted">Which photo is used is set under "Look of the images".</small>
            </div>
          )}
          {on && !own && (auto || !liveImage) && (
            <label class="adm-field"><span>Small label on the made-for-you image</span>
              <input class="adm-input" type="text" value={value.kicker} maxLength={SHARE_LIMITS.kicker} placeholder={auto?.kicker || 'e.g. Blog, Project, Guide'} onInput={(e) => set('kicker', e.currentTarget.value)} />
            </label>
          )}
          {on && <label class="adm-field"><span>Picture description (for screen readers)</span>
            <input class="adm-input" type="text" value={value.imageAlt} placeholder={live?.imageAlt || 'Automatic'} onInput={(e) => set('imageAlt', e.currentTarget.value)} />
          </label>}
          <div class="adm-actions">
            {hasWords(value) && <button type="button" class="adm-btn sm" onClick={() => onChange(blank(path))}>Back to automatic</button>}
            <button type="button" class="adm-btn sm" onClick={() => setN(n + 1)}>Reload live preview</button>
            <a class="adm-btn sm" href={siteUrl(path)} target="_blank" rel="noopener">Open page ↗</a>
          </div>
        </div>
        <div>
          <span class="adm-label">{hasWords(value) ? 'Preview with your changes' : 'Preview'}</span>
          <div class={`adm-card-preview adm-share-card${on ? '' : ' text-only'}`}>
            {on && (image ? <img src={image.startsWith('/') ? siteUrl(image) : image} alt="" loading="lazy" /> : <div class="adm-image-ph">No picture</div>)}
            <div>
              <span>{(share.siteName.trim() || live?.siteName || 'lordbismark.me')}</span>
              <strong>{title.length > SHARE_LIMITS.title ? title.slice(0, SHARE_LIMITS.title - 1) + '…' : title || '…'}</strong>
              <p>{description.length > SHARE_LIMITS.description ? description.slice(0, SHARE_LIMITS.description - 1) + '…' : description}</p>
              <span>{url.replace(/^https:\/\//, '')}</span>
            </div>
          </div>
          <p class="adm-muted adm-small">After saving, apps show the new preview to new shares. To update a preview already posted on Facebook or LinkedIn, refresh it there:</p>
          <div class="adm-actions">
            <a class="adm-btn sm" href={`https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Refresh on Facebook ↗</a>
            <a class="adm-btn sm" href={`https://www.linkedin.com/post-inspector/inspect/${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Refresh on LinkedIn ↗</a>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A sample made-for-you image with the look being edited. */
function StyleSample({ value, dirty }: { value: ShareContent; dirty: boolean }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      const path = ogImagePath('A sample title for a shared page', 'Preview', String(Date.now()));
      setSrc(dirty ? `${path}&s=${encodeURIComponent(JSON.stringify(value.card))}` : path);
    }, 500);
    return () => clearTimeout(t);
  }, [JSON.stringify(value.card), dirty]);
  return (
    <div class="adm-share-sample">
      <span class="adm-label">Sample {dirty ? '(unsaved look)' : ''}</span>
      {src ? <img src={siteUrl(src)} alt="Sample of the made-for-you share image" /> : <div class="adm-image-ph">Loading…</div>}
      {dirty && <small class="adm-muted">Pictures from outside your media library don't show in this sample until you save.</small>}
    </div>
  );
}
