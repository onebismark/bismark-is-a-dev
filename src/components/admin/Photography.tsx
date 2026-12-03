import { useEffect, useRef, useState } from 'preact/hooks';
import { db, slugify, friendlyError } from './db';
import { publish } from './publish';
import { SettingsSection } from './SettingsSection';
import { siteUrl } from './hosts';

interface Album { id: string; slug: string; title: string; description: string; cover_url: string | null; sort_order: number; published: boolean }
interface Photo { id: string; album_id: string; url: string; thumb_url: string | null; width: number | null; height: number | null; caption: string; alt: string; sort_order: number }

const BUCKET = 'media';

/** Make a full-size (≤2000px) and a thumbnail (≤720px) WebP in the browser. */
async function variants(file: File) {
  const bmp = await createImageBitmap(file);
  const make = async (max: number, q: number) => {
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob = await new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('Could not process image'))), 'image/webp', q));
    return { blob, w: c.width, h: c.height };
  };
  const full = await make(2000, 0.82);
  const thumb = await make(720, 0.78);
  bmp.close();
  return { full, thumb };
}

export function Photography() {
  const [tab, setTab] = useState<'albums' | 'text'>('albums');
  return (
    <>
      <div class="adm-subtabs" role="tablist">
        <button role="tab" aria-selected={tab === 'albums'} onClick={() => setTab('albums')}>Albums</button>
        <button role="tab" aria-selected={tab === 'text'} onClick={() => setTab('text')}>Page text</button>
      </div>
      {tab === 'albums' ? <Albums /> : <SettingsSection settingsKey="photography" schemaName="photographySchema" viewHref="/photography" intro="The heading and intro on /photography." />}
    </>
  );
}

function Albums() {
  const [albums, setAlbums] = useState<(Album & { count: number; missingAlt: number })[] | null>(null);
  const [open, setOpen] = useState<Album | null>(null);
  const [msg, setMsg] = useState('');

  async function load() {
    const { data, error } = await db()!.from('albums').select('*, photos(id,alt)').order('sort_order').order('created_at');
    if (error) setMsg(friendlyError(error.message));
    setAlbums(((data ?? []) as any[]).map((a) => ({ ...a, count: a.photos?.length ?? 0, missingAlt: (a.photos ?? []).filter((p: Photo) => !p.alt).length })));
  }
  useEffect(() => { load(); }, []);

  async function create() {
    const title = prompt('Album name (e.g. "Portraits")');
    if (!title?.trim()) return;
    const base = slugify(title);
    let slug = base;
    for (let n = 2; albums?.some((a) => a.slug === slug); n++) slug = `${base}-${n}`;
    const { data, error } = await db()!.from('albums').insert({ title: title.trim(), slug, published: true, sort_order: (albums?.length ?? 0) + 1 }).select().single();
    if (error) { setMsg(friendlyError(error.message)); return; }
    setOpen(data as Album);
  }

  async function move(i: number, d: -1 | 1) {
    if (!albums) return;
    const a = albums[i], b = albums[i + d];
    if (!a || !b) return;
    await Promise.all([
      db()!.from('albums').update({ sort_order: i + d }).eq('id', a.id),
      db()!.from('albums').update({ sort_order: i }).eq('id', b.id),
    ]);
    load(); publish();
  }

  if (open) return <AlbumEditor album={open} onClose={() => { setOpen(null); load(); }} />;

  return (
    <>
      <div class="adm-toolbar">
        <p class="adm-muted adm-small">Shown at <a class="adm-link" href={siteUrl("/photography")} target="_blank" rel="noopener">/photography</a> in this order.</p>
        <button class="adm-btn primary" onClick={create}>New album</button>
      </div>
      {msg && <p class="adm-msg error">{msg}</p>}
      {albums === null ? <p class="adm-muted">Loading…</p> : albums.length === 0 ? (
        <div class="adm-card adm-empty"><p>No albums yet. Create one, then upload your photos.</p><button class="adm-btn primary" onClick={create}>Create your first album</button></div>
      ) : (
        <ul class="adm-albums">
          {albums.map((a, i) => (
            <li class="adm-card">
              <button class="adm-album-cover" onClick={() => setOpen(a)} aria-label={`Edit ${a.title}`}>
                {a.cover_url ? <img src={a.cover_url} alt="" loading="lazy" /> : <span>{a.count ? 'No cover chosen' : 'Empty'}</span>}
              </button>
              <div class="adm-card-head">
                <span>
                  <strong class="adm-title">{a.title} {!a.published && <span class="adm-pill draft">hidden</span>}</strong>
                  <span class="adm-muted adm-small">{a.count} photo{a.count === 1 ? '' : 's'}{a.missingAlt ? ` · ⚠ ${a.missingAlt} without description` : ''}</span>
                </span>
                <span class="adm-row-actions">
                  <button class="adm-btn sm" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button class="adm-btn sm" aria-label="Move later" disabled={i === albums.length - 1} onClick={() => move(i, 1)}>↓</button>
                  <button class="adm-btn sm" onClick={() => setOpen(a)}>Open</button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function AlbumEditor({ album, onClose }: { album: Album; onClose: () => void }) {
  const [a, setA] = useState<Album>(album);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = async () => {
    const { data } = await db()!.from('photos').select('*').eq('album_id', a.id).order('sort_order').order('created_at');
    setPhotos((data as Photo[]) ?? []);
  };
  useEffect(() => { load(); }, []);

  async function saveAlbum(fields: Partial<Album>) {
    const next = { ...a, ...fields };
    const { error } = await db()!.from('albums').update({ title: next.title, slug: next.slug, description: next.description, published: next.published, cover_url: next.cover_url }).eq('id', a.id);
    if (error) { setMsg({ kind: 'error', text: error.code === '23505' ? 'Another album already uses that URL.' : friendlyError(error.message) }); return false; }
    setA(next); setMsg({ kind: 'ok', text: 'Saved. ' + (await publish(next.published ? [`/photography/${next.slug}`, '/photography'] : [])) });
    return true;
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].filter((f) => /^image\//.test(f.type));
    let order = photos?.length ?? 0;
    try {
      for (const [n, file] of list.entries()) {
        setBusy(`Uploading ${n + 1} of ${list.length}…`);
        const { full, thumb } = await variants(file);
        const base = `photos/${a.slug}/${Date.now().toString(36)}-${slugify(file.name.replace(/\.[^.]+$/, '')).slice(0, 40)}`;
        const up = async (path: string, blob: Blob) => {
          const { error } = await db()!.storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' });
          if (error) throw error;
          return db()!.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        };
        const [url, thumb_url] = await Promise.all([up(`${base}.webp`, full.blob), up(`${base}-thumb.webp`, thumb.blob)]);
        const { error } = await db()!.from('photos').insert({ album_id: a.id, url, thumb_url, width: thumb.w, height: thumb.h, sort_order: order++ });
        if (error) throw error;
      }
      setMsg({ kind: 'ok', text: `Uploaded ${list.length} photo${list.length === 1 ? '' : 's'}. Add a short description to each so screen readers and Google understand them. ` + (await publish([`/photography/${a.slug}`])) });
    } catch (e: any) {
      setMsg({ kind: 'error', text: /bucket/i.test(e.message ?? '') ? 'The "media" storage bucket is missing. Re-run supabase/schema.sql.' : friendlyError(e.message) });
    } finally {
      setBusy(''); if (input.current) input.current.value = ''; load();
    }
  }

  async function updatePhoto(p: Photo, fields: Partial<Photo>) {
    setPhotos((list) => list?.map((x) => (x.id === p.id ? { ...x, ...fields } : x)) ?? list);
    await db()!.from('photos').update(fields).eq('id', p.id);
  }

  async function move(i: number, d: -1 | 1) {
    if (!photos) return;
    const next = [...photos];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setPhotos(next);
    await Promise.all(next.map((p, idx) => (p.sort_order !== idx ? db()!.from('photos').update({ sort_order: idx }).eq('id', p.id) : null)));
    load(); publish();
  }

  async function removePhoto(p: Photo) {
    if (!confirm('Delete this photo?')) return;
    const path = (u: string | null) => (u ? decodeURIComponent(u.split(`/object/public/${BUCKET}/`)[1] ?? '') : '');
    await db()!.storage.from(BUCKET).remove([path(p.url), path(p.thumb_url)].filter(Boolean));
    await db()!.from('photos').delete().eq('id', p.id);
    if (a.cover_url && (a.cover_url === p.thumb_url || a.cover_url === p.url)) await saveAlbum({ cover_url: null });
    load(); publish();
  }

  async function deleteAlbum() {
    if (!confirm(`Delete the album "${a.title}" and all ${photos?.length ?? 0} photos in it?`)) return;
    for (const p of photos ?? []) {
      const path = (u: string | null) => (u ? decodeURIComponent(u.split(`/object/public/${BUCKET}/`)[1] ?? '') : '');
      await db()!.storage.from(BUCKET).remove([path(p.url), path(p.thumb_url)].filter(Boolean));
    }
    await db()!.from('albums').delete().eq('id', a.id);
    await publish();
    onClose();
  }

  const missing = (photos ?? []).filter((p) => !p.alt).length;

  return (
    <div>
      <div class="adm-toolbar adm-sticky">
        <button class="adm-btn" onClick={onClose}>← All albums</button>
        <div class="adm-actions">
          {a.published && <a class="adm-btn" href={siteUrl(`/photography/${a.slug}`)} target="_blank" rel="noopener">View ↗</a>}
          <button class="adm-btn" onClick={() => saveAlbum({ published: !a.published })}>{a.published ? 'Hide album' : 'Show album'}</button>
          <button class="adm-btn danger" onClick={deleteAlbum}>Delete album</button>
          <label class="adm-btn primary">
            {busy || 'Upload photos'}
            <input ref={input} class="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!busy} onChange={(e) => upload(e.currentTarget.files)} />
          </label>
        </div>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      {missing > 0 && <p class="adm-msg warn">⚠ {missing} photo{missing === 1 ? ' has' : 's have'} no description (alt text). Add one below so screen readers and search engines understand them.</p>}

      <div class="adm-card adm-form">
        <div class="adm-grid2">
          <label class="adm-field"><span>Album name</span><input class="adm-input" value={a.title} onInput={(e) => setA({ ...a, title: e.currentTarget.value })} onBlur={() => a.title !== album.title && saveAlbum({})} /></label>
          <label class="adm-field"><span>URL</span><input class="adm-input" value={a.slug} onInput={(e) => setA({ ...a, slug: e.currentTarget.value })} onBlur={() => { const s = slugify(a.slug || a.title); setA({ ...a, slug: s }); saveAlbum({ slug: s }); }} />
            <small class="adm-muted">lordbismark.me/photography/{a.slug}</small></label>
        </div>
        <label class="adm-field"><span>Description</span><textarea class="adm-input" rows={2} value={a.description} onInput={(e) => setA({ ...a, description: e.currentTarget.value })} onBlur={() => saveAlbum({})} /></label>
      </div>

      {photos === null ? <p class="adm-muted">Loading…</p> : photos.length === 0 ? (
        <div class="adm-card adm-empty"><p>No photos yet. Click <strong>Upload photos</strong> and pick several at once. They're resized and optimised automatically.</p></div>
      ) : (
        <ul class="adm-photos">
          {photos.map((p, i) => {
            const isCover = a.cover_url === p.thumb_url || a.cover_url === p.url;
            return (
              <li class={`adm-card ${p.alt ? '' : 'no-alt'}`}>
                <div class="adm-photo-img"><img src={p.thumb_url || p.url} alt={p.alt} loading="lazy" />{isCover && <span class="adm-pill published">cover</span>}</div>
                <label class="adm-field"><span>Description (alt text){!p.alt && ' ⚠'}</span>
                  <input class="adm-input" value={p.alt} placeholder="What's in the photo?" onInput={(e) => setPhotos((l) => l?.map((x) => (x.id === p.id ? { ...x, alt: e.currentTarget.value } : x)) ?? l)} onBlur={(e) => updatePhoto(p, { alt: e.currentTarget.value })} />
                </label>
                <label class="adm-field"><span>Caption (optional)</span>
                  <input class="adm-input" value={p.caption} onInput={(e) => setPhotos((l) => l?.map((x) => (x.id === p.id ? { ...x, caption: e.currentTarget.value } : x)) ?? l)} onBlur={(e) => updatePhoto(p, { caption: e.currentTarget.value })} />
                </label>
                <div class="adm-row-actions">
                  <button class="adm-btn sm" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)}>←</button>
                  <button class="adm-btn sm" aria-label="Move later" disabled={i === photos.length - 1} onClick={() => move(i, 1)}>→</button>
                  {!isCover && <button class="adm-btn sm" onClick={() => saveAlbum({ cover_url: p.thumb_url || p.url })}>Set as cover</button>}
                  <button class="adm-btn sm danger" onClick={() => removePhoto(p)}>Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
