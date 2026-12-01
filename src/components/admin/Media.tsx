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

async function upload(files: File[]): Promise<string[]> {
  const urls: string[] = [];
  for (const file of files) {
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
      setMsg({ kind: 'ok', text: `Uploaded ${urls.length} file${urls.length > 1 ? 's' : ''}.` });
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
        <p class="adm-muted adm-small">Images up to 10 MB (PNG, JPG, WebP, GIF, SVG, AVIF) and PDFs. Files are public once uploaded.</p>
        <label class="adm-btn primary">
          {busy ? 'Uploading…' : 'Upload files'}
          <input ref={input} class="sr-only" type="file" multiple accept="image/*,application/pdf" onChange={(e) => onFiles(e.currentTarget.files)} disabled={busy} />
        </label>
      </div>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      {files === null ? <p class="adm-muted">Loading…</p> : files.length === 0 ? <div class="adm-card adm-empty"><p>No files yet. Upload your first image.</p></div> : (
        <ul class="adm-media">
          {files.map((f) => (
            <li class="adm-card">
              {/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(f.name) ? <img src={f.url} alt="" loading="lazy" /> : <div class="adm-image-ph">PDF</div>}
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
    <div class="adm-modal" role="dialog" aria-modal="true" aria-label="Choose an image" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="adm-modal-box">
        <div class="adm-toolbar"><h2>Choose an image</h2><button class="adm-btn" onClick={close}>Close</button></div>
        <Media onPick={(url) => { cb(url); close(); }} />
      </div>
    </div>,
    host,
  );
}
