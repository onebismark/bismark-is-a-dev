import { useEffect, useState } from 'preact/hooks';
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
  const url = `/preview/${path.replace(/^\/+/, '')}?t=${encodeURIComponent(await accessToken())}`;
  if (win) win.location.href = url; else location.href = url;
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
