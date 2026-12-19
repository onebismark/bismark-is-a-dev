import { useState } from 'preact/hooks';

export type Field =
  | { k: string; label: string; type: 'text' | 'url' | 'textarea' | 'color' | 'bool' | 'image'; help?: string; rows?: number; placeholder?: string }
  | { k: string; label: string; type: 'strings'; help?: string }
  /** Several pictures (an array of URLs): thumbnails, add from the media library, reorder, remove. */
  | { k: string; label: string; type: 'images'; help?: string }
  /** A sound file (MP3 …): link + "Choose…" from the media library + a player to check it. */
  | { k: string; label: string; type: 'audio'; help?: string }
  | { k: string; label: string; type: 'group'; fields: Field[]; help?: string; open?: boolean; /** Child fields live on the parent object (just visually grouped). */ flat?: boolean }
  | { k: string; label: string; type: 'list'; fields: Field[]; itemLabel: string; titleKey?: string; help?: string; /** Starting values for a new item. */ newItem?: () => Record<string, unknown>; /** New items go first (e.g. newest-first notes). */ addToTop?: boolean }
  /** Show/hide + reorder a fixed set of sections: value is [{ id, show }] */
  | { k: string; label: string; type: 'sections'; options: Record<string, string>; help?: string }
  /** A grid of on/off switches: one row per object (row.key = a child object, blank = this one), one column per setting. */
  | { k: string; label: string; type: 'toggleGrid'; rows: { label: string; key: string; hint?: string }[]; cols: { k: string; label: string }[]; help?: string }
  /** Pick one of a few fixed choices. */
  | { k: string; label: string; type: 'select'; options: [string, string][]; help?: string }
  /** Live preview of the logo and favicon (reads the brand fields next to it; stores nothing). */
  | { k: string; label: string; type: 'brandPreview' };

type Obj = Record<string, any>;

/** Schema-driven editor for nested settings objects. */
export function Fields({ schema, value, onChange, pickImage }: { schema: Field[]; value: Obj; onChange: (v: Obj) => void; pickImage?: (cb: (url: string) => void) => void }) {
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  return (
    <div class="adm-fields">
      {schema.map((f) => {
        const v = value?.[f.k];
        switch (f.type) {
          case 'text':
          case 'url':
            return (
              <label class="adm-field" key={f.k}><span>{f.label}</span>
                <input class="adm-input" type="text" inputMode={f.type === 'url' ? 'url' : undefined} value={v ?? ''} placeholder={'placeholder' in f ? f.placeholder : undefined} onInput={(e) => set(f.k, e.currentTarget.value)} />
                {f.help && <small class="adm-muted">{f.help}</small>}
              </label>
            );
          case 'select':
            return (
              <label class="adm-field" key={f.k}><span>{f.label}</span>
                <select class="adm-input" value={v ?? f.options[0]?.[0] ?? ''} onChange={(e) => set(f.k, e.currentTarget.value)}>
                  {f.options.map(([val, text]) => <option value={val} key={val}>{text}</option>)}
                </select>
                {f.help && <small class="adm-muted">{f.help}</small>}
              </label>
            );
          case 'textarea':
            return (
              <label class="adm-field" key={f.k}><span>{f.label}</span>
                <textarea class="adm-input" rows={('rows' in f && f.rows) || 3} value={v ?? ''} onInput={(e) => set(f.k, e.currentTarget.value)} />
                {f.help && <small class="adm-muted">{f.help}</small>}
              </label>
            );
          case 'image':
            return (
              <div class="adm-field" key={f.k}><span>{f.label}</span>
                <div class="adm-image-field">
                  {v ? <img src={v} alt="" /> : <div class="adm-image-ph">Default</div>}
                  <input class="adm-input" type="text" value={v ?? ''} placeholder="https://… (blank = default)" onInput={(e) => set(f.k, e.currentTarget.value)} />
                  {pickImage && <button type="button" class="adm-btn sm" onClick={() => pickImage((url) => set(f.k, url))}>Choose…</button>}
                  {v && <button type="button" class="adm-btn sm" onClick={() => set(f.k, '')}>Reset</button>}
                </div>
                {f.help && <small class="adm-muted">{f.help}</small>}
              </div>
            );
          case 'audio':
            return (
              <div class="adm-field" key={f.k}><span>{f.label}</span>
                <div class="adm-image-field">
                  <input class="adm-input" type="text" value={v ?? ''} placeholder="https://… .mp3 (blank = none)" onInput={(e) => set(f.k, e.currentTarget.value)} />
                  {pickImage && <button type="button" class="adm-btn sm" onClick={() => pickImage((url) => set(f.k, url))}>Choose…</button>}
                  {v && <button type="button" class="adm-btn sm" onClick={() => set(f.k, '')}>Remove</button>}
                </div>
                {v && <audio controls preload="none" src={v} style="width:100%;margin-top:.5rem" />}
                {f.help && <small class="adm-muted">{f.help}</small>}
              </div>
            );
          case 'color':
            return (
              <div class="adm-field adm-color" key={f.k}><span>{f.label}</span>
                <div>
                  <input type="color" aria-label={f.label} value={/^#[0-9a-f]{6}$/i.test(v || '') ? v : '#000000'} onInput={(e) => set(f.k, e.currentTarget.value)} />
                  <input class="adm-input" type="text" value={v ?? ''} placeholder="default" onInput={(e) => set(f.k, e.currentTarget.value)} />
                  {v && <button type="button" class="adm-btn sm" onClick={() => set(f.k, '')}>Default</button>}
                </div>
                {f.help && <small class="adm-muted">{f.help}</small>}
              </div>
            );
          case 'bool':
            return (
              <label class="adm-check adm-field" key={f.k}>
                <input type="checkbox" checked={!!v} onChange={(e) => set(f.k, e.currentTarget.checked)} /> {f.label}
              </label>
            );
          case 'strings':
            return <StringsField key={f.k} label={f.label} help={f.help} value={v ?? []} onChange={(nv) => set(f.k, nv)} />;
          case 'images':
            return <ImagesField key={f.k} label={f.label} help={f.help} value={v ?? []} onChange={(nv) => set(f.k, nv)} pickImage={pickImage} />;
          case 'group':
            return (
              <details class="adm-group" key={f.k} open={f.open}>
                <summary>{f.label}</summary>
                {f.help && <p class="adm-muted adm-small">{f.help}</p>}
                {f.flat
                  ? <Fields schema={f.fields} value={value} onChange={onChange} pickImage={pickImage} />
                  : <Fields schema={f.fields} value={v ?? {}} onChange={(nv) => set(f.k, nv)} pickImage={pickImage} />}
              </details>
            );
          case 'toggleGrid':
            return (
              <div class="adm-field" key={f.k}><span>{f.label}</span>
                <table class="adm-toggle-grid">
                  <thead><tr><th scope="col"><span class="sr-only">Item</span></th>{f.cols.map((c) => <th scope="col">{c.label}</th>)}</tr></thead>
                  <tbody>
                    {f.rows.map((r) => {
                      const obj = (r.key ? value[r.key] : value) ?? {};
                      return (
                        <tr>
                          <th scope="row">{r.label}{r.hint && <small class="adm-muted"> {r.hint}</small>}</th>
                          {f.cols.map((c) => (
                            <td><input type="checkbox" aria-label={`${r.label}: ${c.label}`} checked={obj[c.k] !== false}
                              onChange={(e) => { const nv = { ...obj, [c.k]: e.currentTarget.checked }; onChange(r.key ? { ...value, [r.key]: nv } : { ...value, ...nv }); }} /></td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {f.help && <small class="adm-muted">{f.help}</small>}
              </div>
            );
          case 'brandPreview':
            return <BrandPreview key={f.k} v={value} />;
          case 'list':
            return <ListField key={f.k} field={f} items={v ?? []} onChange={(nv) => set(f.k, nv)} pickImage={pickImage} />;
          case 'sections':
            return <SectionsField key={f.k} field={f} value={v} onChange={(nv) => set(f.k, nv)} />;
        }
      })}
    </div>
  );
}

type SectionRow = { id: string; show: boolean };
/** Every known section once, in the saved order; new ones are added at the end, hidden. */
export function normaliseSections(value: unknown, options: Record<string, string>): SectionRow[] {
  const rows = (Array.isArray(value) ? value : []).filter((r): r is SectionRow => !!r && typeof r.id === 'string' && r.id in options);
  const seen = new Set(rows.map((r) => r.id));
  return [...rows.filter((r, i) => rows.findIndex((x) => x.id === r.id) === i), ...Object.keys(options).filter((id) => !seen.has(id)).map((id) => ({ id, show: false }))];
}

function SectionsField({ field, value, onChange }: { field: Extract<Field, { type: 'sections' }>; value: unknown; onChange: (v: SectionRow[]) => void }) {
  const rows = normaliseSections(value, field.options);
  const move = (i: number, d: number) => { const n = [...rows]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  return (
    <fieldset class="adm-field adm-sections">
      <legend>{field.label}</legend>
      {field.help && <p class="adm-muted adm-small">{field.help}</p>}
      <ol>
        {rows.map((r, i) => (
          <li class={r.show ? '' : 'off'}>
            <label class="adm-check"><input type="checkbox" checked={r.show} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, show: e.currentTarget.checked } : x)))} /> {field.options[r.id]}</label>
            <span class="adm-actions">
              <button type="button" class="adm-btn sm" aria-label={`Move ${field.options[r.id]} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" class="adm-btn sm" aria-label={`Move ${field.options[r.id]} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</button>
            </span>
          </li>
        ))}
      </ol>
    </fieldset>
  );
}

function ListField({ field, items, onChange, pickImage }: { field: Extract<Field, { type: 'list' }>; items: Obj[]; onChange: (v: Obj[]) => void; pickImage?: (cb: (url: string) => void) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const blank = () => Object.fromEntries(field.fields.map((f) => [f.k, f.type === 'list' || f.type === 'strings' || f.type === 'images' ? [] : f.type === 'bool' ? false : f.type === 'group' ? {} : f.type === 'select' ? f.options[0]?.[0] ?? '' : '']));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    setOpen(open === i ? j : open);
  };
  const titleKey = field.titleKey ?? field.fields[0]?.k;
  return (
    <div class="adm-field adm-list">
      <span>{field.label}</span>
      {field.help && <small class="adm-muted">{field.help}</small>}
      <ol>
        {items.map((it, i) => (
          <li key={i} class={open === i ? 'open' : ''}>
            <div class="adm-list-head">
              <button type="button" class="adm-list-title" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                <span aria-hidden="true">{open === i ? '▾' : '▸'}</span> {String(it?.[titleKey] || `${field.itemLabel} ${i + 1}`)}
              </button>
              <button type="button" class="adm-btn sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" class="adm-btn sm" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button type="button" class="adm-btn sm danger" aria-label={`Remove ${field.itemLabel}`} onClick={() => { onChange(items.filter((_, x) => x !== i)); setOpen(null); }}>✕</button>
            </div>
            {open === i && (
              <div class="adm-list-body">
                <Fields schema={field.fields} value={it} onChange={(nv) => onChange(items.map((x, xi) => (xi === i ? nv : x)))} pickImage={pickImage} />
              </div>
            )}
          </li>
        ))}
      </ol>
      <button type="button" class="adm-btn sm" onClick={() => {
        const item = { ...blank(), ...(field.newItem?.() ?? {}) };
        if (field.addToTop) { onChange([item, ...items]); setOpen(0); } else { onChange([...items, item]); setOpen(items.length); }
      }}>+ Add {field.itemLabel}</button>
    </div>
  );
}


/** What the logo (menu bar) and favicon (browser tab) will look like, from the values being edited. */
function BrandPreview({ v }: { v: Obj }) {
  const img = (s: unknown) => (typeof s === 'string' && /^(https?:)?\/\//.test(s.trim()) ? s.trim() : '');
  const badgeImg = img(v.brandMarkImage);
  const badgeText = Array.from(String(v.brandMarkText ?? '').trim() || '⬡').slice(0, 3).join('');
  let favImg = img(v.faviconUrl);
  let favText = String(v.iconText || `${v.brandFirst?.[0] ?? ''}${v.brandSecond?.[0] ?? ''}` || 'L').trim().slice(0, 3);
  if (v.faviconMatchLogo) {
    if (badgeImg) favImg = badgeImg;
    else { favImg = ''; if (/^[A-Za-z0-9&]{1,3}$/.test(badgeText)) favText = badgeText; }
  }
  return (
    <div class="adm-brand-preview" aria-label="Preview">
      <div class="adm-bp-bar">
        {v.brandMarkShow !== false && (badgeImg
          ? <span class="adm-bp-badge img"><img src={badgeImg} alt="" /></span>
          : <span class={`adm-bp-badge${Array.from(badgeText).length > 1 ? ' sm' : ''}`}>{badgeText}</span>)}
        <span class="adm-bp-name">{v.brandFirst || 'Lord'} <em>{v.brandSecond || 'Bismark'}</em></span>
        <span class="adm-bp-hint">menu bar</span>
      </div>
      <div class="adm-bp-tab">
        {favImg ? <img class="adm-bp-fav" src={favImg} alt="" /> : <span class="adm-bp-fav letters">{favText}</span>}
        <span class="adm-bp-title">{v.defaultTitle || 'Lord Bismark'}</span>
        <span class="adm-bp-x" aria-hidden="true">×</span>
        <span class="adm-bp-hint">browser tab</span>
      </div>
      <div class="adm-bp-home">
        {favImg ? <img src={favImg} alt="" /> : <span class="letters">{favText}</span>}
        <small>phone home screen</small>
      </div>
    </div>
  );
}

/** One item per line. Keeps what you type (blank lines included) until you leave the box, so Enter works. */
function StringsField({ label, help, value, onChange }: { label: string; help?: string; value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const tidy = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
  const text = draft ?? value.join('\n');
  return (
    <label class="adm-field"><span>{label}</span>
      <textarea class="adm-input" rows={Math.max(2, text.split('\n').length + 1)} value={text}
        onInput={(e) => { const t = e.currentTarget.value; setDraft(t); onChange(tidy(t)); }}
        onBlur={() => setDraft(null)} />
      <small class="adm-muted">{help ?? 'One per line.'}</small>
    </label>
  );
}

function ImagesField({ label, help, value, onChange, pickImage }: { label: string; help?: string; value: string[]; onChange: (v: string[]) => void; pickImage?: (cb: (url: string) => void) => void }) {
  const [url, setUrl] = useState('');
  const list = value.filter(Boolean);
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= list.length) return; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  const add = (u: string) => { const t = u.trim(); if (t) onChange([...list, t]); };
  return (
    <div class="adm-field"><span>{label}</span>
      {list.length > 0 && (
        <ul class="adm-images">
          {list.map((src, i) => (
            <li key={src + i}>
              <img src={src} alt="" loading="lazy" />
              <div class="adm-row-actions">
                <button type="button" class="adm-btn sm" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)}>←</button>
                <button type="button" class="adm-btn sm" aria-label="Move later" disabled={i === list.length - 1} onClick={() => move(i, 1)}>→</button>
                <button type="button" class="adm-btn sm danger" aria-label="Remove picture" onClick={() => onChange(list.filter((_, x) => x !== i))}>✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div class="adm-image-field">
        {pickImage && <button type="button" class="adm-btn sm" onClick={() => pickImage((u) => add(u))}>Add from Media…</button>}
        <input class="adm-input" type="url" value={url} placeholder="or paste an image link" onInput={(e) => setUrl(e.currentTarget.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(url); setUrl(''); } }} />
        <button type="button" class="adm-btn sm" disabled={!url.trim()} onClick={() => { add(url); setUrl(''); }}>Add</button>
      </div>
      {help && <small class="adm-muted">{help}</small>}
    </div>
  );
}
