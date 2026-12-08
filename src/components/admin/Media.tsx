import { useEffect, useRef, useState } from 'preact/hooks';
import { render } from 'preact';
import { db, friendlyError } from './db';

interface FileItem { name: string; url: string; size: number; created_at: string }
const BUCKET = 'media';

async function listFiles(): Promise<FileItem[]> {
  const { data, error } = await db()!.storage.from(BUCKET).list('', { limit: 500, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) throw error;
  return (data ?? [])
    .filter((f) => f.id && !f.name.startsWith('.'))
    .map((f) => ({ name: f.name, url: db()!.storage.from(BUCKET).getPublicUrl(f.name).data.publicUrl, size: (f.metadata as any)?.size ?? 0, created_at: f.created_at ?? '' }));
}

/** Shrink large photos (max 2000px, WebP) in the browser before uploading. GIF/SVG/PDF are left alone. */
async function optimise(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 400_000) { bmp.close(); return file; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  } catch {
    return file;
  }
}

let lastSaving = { before: 0, after: 0 };
async function upload(files: File[]): Promise<string[]> {
  const urls: string[] = [];
  lastSaving = { before: 0, after: 0 };
  for (const original of files) {
    const file = await optimise(original);
    lastSaving.before += original.size; lastSaving.after += file.size;
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '');
    const name = `${Date.now().toString(36)}-${safe}`;
    const { error } = await db()!.storage.from(BUCKET).upload(name, file, { cacheControl: '31536000', upsert: false, contentType: file.type });
    if (error) throw error;
    urls.push(db()!.storage.from(BUCKET).getPublicUrl(name).data.publicUrl);
  }
  return urls;
}

const fmtSize = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function Media({ onPick }: { onPick?: (url: string) => void }) {
  const [files, setFiles] = useState<FileItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = () => listFiles().then(setFiles).catch((e) => { setFiles([]); setMsg({ kind: 'error', text: `${e.message}. Did you re-run supabase/schema.sql? It creates the "media" storage bucket.` }); });
  useEffect(() => { load(); }, []);

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true); setMsg(null);
    try {
      const urls = await upload([...list]);
      const saved = lastSaving.before - lastSaving.after;
      setMsg({ kind: 'ok', text: `Uploaded ${urls.length} file${urls.length > 1 ? 's' : ''}.${saved > 20_000 ? ` Photos were resized and converted to WebP: ${fmtSize(lastSaving.before)} → ${fmtSize(lastSaving.after)} (${Math.round((saved / lastSaving.before) * 100)}% smaller), so pages load faster.` : ''}` });
      await load();
      if (onPick && urls.length === 1) onPick(urls[0]);
    } catch (e: any) {
      setMsg({ kind: 'error', text: /bucket not found/i.test(e.message ?? '') ? 'The "media" storage bucket is missing. Re-run supabase/schema.sql, or create a public bucket named "media" in Supabase → Storage.' : friendlyError(e.message) });
    } finally { setBusy(false); if (input.current) input.current.value = ''; }
  }

  async function remove(f: FileItem) {
    if (!confirm(`Delete ${f.name}? Pages using this image will show a broken image.`)) return;
    await db()!.storage.from(BUCKET).remove([f.name]);
    load();
  }

  async function copy(url: string) {
    try { await navigator.clipboard.writeText(url); setMsg({ kind: 'ok', text: 'Link copied. Paste it into any image field, post or page.' }); }
    catch { prompt('Copy this link:', url); }
  }

  return (
    <div>
      <div class="adm-toolbar">
        <p class="adm-muted adm-small">Images up to 10 MB (PNG, JPG, WebP, GIF, SVG, AVIF), PDFs and songs (MP3, M4A). Big photos are resized to 2000px WebP automatically. Files are public once uploaded.</p>
        <label class="adm-btn primary">
          {busy ? 'Uploading…' : 'Upload files'}
          <input ref={input} class="sr-only" type="file" multiple accept="image/*,application/pdf,audio/*" onChange={(e) => onFiles(e.currentTarget.files)} disabled={busy} />
        </label>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      {files === null ? <p class="adm-muted">Loading…</p> : files.length === 0 ? <div class="adm-card adm-empty"><p>No files yet. Upload your first image.</p></div> : (
        <ul class="adm-media">
          {files.map((f) => (
            <li class="adm-card">
              {/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(f.name) ? <img src={f.url} alt="" loading="lazy" /> : <div class="adm-image-ph">{/\.(mp3|m4a|aac|ogg|wav|webm)$/i.test(f.name) ? 'Audio' : 'PDF'}</div>}
              <span class="adm-small adm-clip1" title={f.name}>{f.name}</span>
              <span class="adm-muted adm-small">{fmtSize(f.size)}</span>
              <div class="adm-row-actions">
                {onPick
                  ? <button class="adm-btn sm primary" onClick={() => onPick(f.url)}>Use this</button>
                  : <button class="adm-btn sm" onClick={() => copy(f.url)}>Copy link</button>}
                {!onPick && <button class="adm-btn sm danger" onClick={() => remove(f)}>Delete</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Opens the media library in a dialog and calls back with the chosen file URL. */
export function pickMedia(cb: (url: string) => void) {
  const host = document.createElement('div');
  document.body.append(host);
  const close = () => { render(null, host); host.remove(); };
  render(
    <div class="adm-modal" role="dialog" aria-modal="true" aria-label="Choose a file" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="adm-modal-box">
        <div class="adm-toolbar"><h2>Choose a file</h2><button class="adm-btn" onClick={close}>Close</button></div>
        <Media onPick={(url) => { cb(url); close(); }} />
      </div>
    </div>,
    host,
  );
}
