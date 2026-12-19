import { useEffect, useRef, useState } from 'preact/hooks';
import { render } from 'preact';
import { db, fmtDate, friendlyError } from './db';

/** Signed-in user's access token (for admin-only API routes). */
export async function accessToken(): Promise<string> {
  const { data } = await db()!.auth.getSession();
  return data.session?.access_token ?? '';
}

/** Save an unpublished draft and open the site preview in a new tab. */
export async function openPreview(draftKey: string, value: unknown, path: string) {
  const win = window.open('about:blank', '_blank'); // open now so pop-up blockers allow it
  const { error } = await db()!.from('drafts').upsert({ key: draftKey, value, updated_at: new Date().toISOString() });
  if (error) { win?.close(); alert(friendlyError(error.message)); return; }
  const clean = path.replace(/^\/+|\/+$/g, '');
  const url = `/preview${clean ? `/${clean}` : ''}?t=${encodeURIComponent(await accessToken())}`;
  if (win) win.location.href = url; else location.href = url;
}

/** Forget a preview draft once the real thing is saved (old drafts are ignored anyway). */
export async function clearDraft(draftKey: string) {
  try { await db()!.from('drafts').delete().eq('key', draftKey); } catch { /* fine: newer saves win over drafts */ }
}

/** Where each settings section shows on the site, for Preview and Live preview. */
export const SETTINGS_PREVIEW: Record<string, string> = {
  home: '', site: '', theme: '', tools: 'tools', blog: 'blog', projects_page: 'projects', photography: 'photography',
  links: 'links', til: 'til', cv: 'cv', notfound: 'this-page-does-not-exist', share: '',
};

/**
 * Live preview beside the editor: the real page with your unsaved changes, redrawn a moment
 * after you stop typing. Keeps your place on the page between redraws.
 */
export function LivePreview({ draftKey, value, path, onClose, float = false }: { draftKey: string; value: unknown; path: string; onClose: () => void; /** Pinned to the right of the screen (editors with their own layout). */ float?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<'saving' | 'loading' | 'ready' | 'error'>('saving');
  const [err, setErr] = useState('');
  const [device, setDevice] = useState<'phone' | 'desktop'>(() => (innerWidth < 1100 ? 'phone' : 'desktop'));
  const [n, setN] = useState(0);
  const [small, setSmall] = useState(false);
  useEffect(() => { document.body.classList.add('adm-live-on'); return () => document.body.classList.remove('adm-live-on'); }, []);
  const json = JSON.stringify(value);
  const url = useRef('');
  useEffect(() => {
    let stop = false;
    const t = setTimeout(async () => {
      setState('saving');
      const { error } = await db()!.from('drafts').upsert({ key: draftKey, value, updated_at: new Date().toISOString() });
      if (stop) return;
      if (error) { setErr(friendlyError(error.message)); setState('error'); return; }
      const f = frame.current;
      let y = 0;
      try { y = f?.contentWindow?.scrollY ?? 0; } catch { /* other site */ }
      const clean = path.replace(/^\/+|\/+$/g, '');
      url.current = `/preview${clean ? `/${clean}` : ''}?t=${encodeURIComponent(await accessToken())}&_=${Date.now()}`;
      if (!f) return;
      setState('loading');
      f.onload = () => { try { f.contentWindow?.scrollTo(0, y); } catch { /* ignore */ } setState('ready'); };
      f.src = url.current;
    }, n === 0 && !url.current ? 0 : 900);
    return () => { stop = true; clearTimeout(t); };
  }, [json, path, n]);
  return (
    <aside class={`adm-live${float ? ' float' : ''}${small ? ' small' : ''}`} aria-label="Live preview">
      <div class="adm-live-bar">
        <strong>Live preview</strong>
        <span class="adm-muted adm-small" role="status">{state === 'saving' ? 'Updating…' : state === 'loading' ? 'Loading…' : state === 'error' ? err : 'Up to date · not live yet'}</span>
        <span class="adm-actions">
          <button type="button" class="adm-btn sm adm-live-dev" aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}>Phone</button>
          <button type="button" class="adm-btn sm adm-live-dev" aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>Desktop</button>
          <button type="button" class="adm-btn sm" onClick={() => setN(n + 1)} title="Redraw now">↻</button>
          <button type="button" class="adm-btn sm" onClick={() => url.current && window.open(url.current, '_blank')}>New tab ↗</button>
          <button type="button" class="adm-btn sm adm-live-min" aria-expanded={!small} onClick={() => setSmall(!small)}>{small ? 'Show' : 'Minimise'}</button>
          <button type="button" class="adm-btn sm" onClick={onClose} aria-label="Close live preview">✕</button>
        </span>
      </div>
      <div class={`adm-live-stage ${device}`}>
        <iframe ref={frame} title="Live preview of your unsaved changes" />
      </div>
    </aside>
  );
}

interface Revision { id: number; action: string; data: Record<string, any>; created_at: string }

/** Version-history dialog. Calls onRestore with the chosen version's data. */
export function showHistory(entity: 'settings' | 'pages' | 'posts', key: string, title: string, onRestore: (data: Record<string, any>) => void) {
  const host = document.createElement('div');
  document.body.append(host);
  const close = () => { render(null, host); host.remove(); };
  render(<HistoryDialog entity={entity} entityKey={key} title={title} onClose={close} onRestore={(d) => { onRestore(d); close(); }} />, host);
}

function HistoryDialog({ entity, entityKey, title, onClose, onRestore }: { entity: string; entityKey: string; title: string; onClose: () => void; onRestore: (d: Record<string, any>) => void }) {
  const [list, setList] = useState<Revision[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    db()!.from('revisions').select('id,action,data,created_at').eq('entity', entity).eq('entity_key', entityKey).order('id', { ascending: false }).limit(50)
      .then(({ data, error }) => { if (error) setError(friendlyError(error.message)); setList((data as Revision[]) ?? []); });
  }, []);
  const label = (r: Revision) => r.data?.title ?? r.data?.value?.name ?? r.data?.value?.brandFirst ?? '';
  return (
    <div class="adm-modal" role="dialog" aria-modal="true" aria-label={`History: ${title}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="adm-modal-box">
        <div class="adm-toolbar"><h2>Version history: {title}</h2><button class="adm-btn" onClick={onClose}>Close</button></div>
        <p class="adm-muted adm-small">The last 50 saves are kept. Restoring loads that version into the editor; click Save to make it live.</p>
        {error && <p class="adm-msg error">{error}</p>}
        {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? <p class="adm-muted">No saved versions yet. History starts with your next save.</p> : (
          <ul class="adm-list adm-history">
            {list.map((r, i) => (
              <li class="adm-card">
                <div class="adm-card-head">
                  <span>
                    <strong class="adm-title">{fmtDate(r.created_at)} {i === 0 && <span class="adm-pill published">current</span>}</strong>
                    <span class="adm-muted adm-small">{r.action === 'DELETE' ? 'Deleted / reset' : r.action === 'INSERT' ? 'First save' : 'Saved'}{label(r) ? ` · ${String(label(r)).slice(0, 60)}` : ''}</span>
                  </span>
                  {r.action !== 'DELETE' && i !== 0 && <button class="adm-btn sm" onClick={() => onRestore(r.data)}>Restore this version</button>}
                  {r.action === 'DELETE' && <button class="adm-btn sm" onClick={() => onRestore(r.data)}>Restore</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Inline email reply box for messages and guest submissions. */
export function ReplyBox({ kind, id, to, defaultSubject, repliedAt, onSent }: { kind: 'message' | 'guest'; id: string; to: string; defaultSubject: string; repliedAt?: string | null; onSent?: () => void }) {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState(defaultSubject);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  async function send() {
    setBusy(true); setMsg(null);
    const res = await fetch('/api/reply', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await accessToken()}` }, body: JSON.stringify({ kind, id, subject, text }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg({ kind: 'error', text: data.error || 'Could not send.' }); return; }
    setMsg({ kind: 'ok', text: `Reply sent to ${to}.` }); setText(''); setOpen(false); onSent?.();
  }
  if (!open) return (
    <div class="adm-actions">
      <button class="adm-btn primary" onClick={() => setOpen(true)}>Reply</button>
      {repliedAt && <span class="adm-muted adm-small">Replied {fmtDate(repliedAt)}</span>}
      {msg && <span class={`adm-small ${msg.kind === 'ok' ? 'adm-ok' : 'adm-err'}`}>{msg.text}</span>}
    </div>
  );
  return (
    <div class="adm-reply">
      <label class="adm-field"><span>To</span><input class="adm-input" value={to} disabled /></label>
      <label class="adm-field"><span>Subject</span><input class="adm-input" value={subject} onInput={(e) => setSubject(e.currentTarget.value)} /></label>
      <label class="adm-field"><span>Message</span><textarea class="adm-input" rows={6} value={text} onInput={(e) => setText(e.currentTarget.value)} placeholder="Write your reply… Your signature is added automatically." /></label>
      {msg && <p class={`adm-msg ${msg.kind}`}>{msg.text}</p>}
      <div class="adm-actions">
        <button class="adm-btn primary" disabled={busy || !text.trim()} onClick={send}>{busy ? 'Sending…' : 'Send reply'}</button>
        <button class="adm-btn" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
