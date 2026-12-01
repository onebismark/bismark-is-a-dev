import { useEffect, useState } from 'preact/hooks';
import { db } from './db';

export function Account({ email }: { email: string }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function submit(e: Event) {
    e.preventDefault();
    if (pw.length < 10) { setMsg({ kind: 'error', text: 'Use at least 10 characters.' }); return; }
    if (pw !== pw2) { setMsg({ kind: 'error', text: "The two passwords don't match." }); return; }
    const { error } = await db()!.auth.updateUser({ password: pw });
    setMsg(error ? { kind: 'error', text: error.message } : { kind: 'ok', text: 'Password updated.' });
    if (!error) { setPw(''); setPw2(''); }
  }

  return (
    <div class="adm-cols">
      <form class="adm-card" onSubmit={submit}>
        <h2>Change password</h2>
        <p class="adm-muted adm-small">Signed in as {email}</p>
        <label class="adm-field"><span>New password</span><input class="adm-input" type="password" autocomplete="new-password" value={pw} onInput={(e) => setPw(e.currentTarget.value)} /></label>
        <label class="adm-field"><span>Repeat new password</span><input class="adm-input" type="password" autocomplete="new-password" value={pw2} onInput={(e) => setPw2(e.currentTarget.value)} /></label>
        {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
        <button class="adm-btn primary">Update password</button>
      </form>
      <TwoFactor />
      <Backup />
      <section class="adm-card">
        <h2>Sessions</h2>
        <p class="adm-muted">Sign out of the dashboard on every device, for example after using a shared computer.</p>
        <button class="adm-btn danger" onClick={() => db()!.auth.signOut({ scope: 'global' })}>Sign out everywhere</button>
      </section>
    </div>
  );
}

function TwoFactor() {
  const [factorId, setFactorId] = useState<string | null | undefined>(undefined);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = async () => {
    const { data } = await db()!.auth.mfa.listFactors();
    setFactorId(data?.totp?.find((f) => f.status === 'verified')?.id ?? null);
  };
  useEffect(() => { load(); }, []);

  async function start() {
    setMsg(null);
    // clear half-finished setups first
    const { data: all } = await db()!.auth.mfa.listFactors();
    for (const f of all?.all ?? []) if (f.status !== 'verified') await db()!.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await db()!.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` });
    if (error || !data) { setMsg({ kind: 'error', text: error?.message ?? 'Could not start setup.' }); return; }
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }
  async function verify(e: Event) {
    e.preventDefault();
    if (!enroll) return;
    const { error } = await db()!.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.replace(/\s/g, '') });
    if (error) { setMsg({ kind: 'error', text: 'That code is wrong or expired. Try the newest one.' }); return; }
    setEnroll(null); setCode(''); setMsg({ kind: 'ok', text: 'Two-factor login is on. You will be asked for a code each time you sign in.' }); load();
  }
  async function disable() {
    if (!factorId || !confirm('Turn off two-factor login?')) return;
    const { error } = await db()!.auth.mfa.unenroll({ factorId });
    setMsg(error ? { kind: 'error', text: error.message } : { kind: 'ok', text: 'Two-factor login is off.' });
    load();
  }

  return (
    <section class="adm-card">
      <h2>Two-factor login</h2>
      {factorId === undefined ? <p class="adm-muted">Loading…</p> : factorId ? (
        <>
          <p class="adm-muted"><span class="adm-pill published">on</span> Signing in needs your password and a code from your authenticator app.</p>
          <button class="adm-btn danger" onClick={disable}>Turn off</button>
        </>
      ) : enroll ? (
        <form onSubmit={verify}>
          <p class="adm-muted adm-small">1. Scan this with Google Authenticator, Authy, 1Password or similar. 2. Enter the 6-digit code it shows.</p>
          <img class="adm-qr" src={enroll.qr} alt="QR code for your authenticator app" width="180" height="180" />
          <p class="adm-small adm-muted">Can't scan? Enter this key: <code>{enroll.secret}</code></p>
          <label class="adm-field"><span>Code</span><input class="adm-input" inputMode="numeric" autocomplete="one-time-code" maxLength={7} required value={code} onInput={(e) => setCode(e.currentTarget.value)} /></label>
          <div class="adm-actions"><button class="adm-btn primary">Turn on</button><button type="button" class="adm-btn" onClick={() => setEnroll(null)}>Cancel</button></div>
        </form>
      ) : (
        <>
          <p class="adm-muted">Protect the dashboard with a code from your phone, so a stolen password isn't enough.</p>
          <button class="adm-btn primary" onClick={start}>Set up two-factor login</button>
        </>
      )}
      {msg && <p class={`adm-msg ${msg.kind}`} role="status" style="margin-top:1rem">{msg.text}</p>}
    </section>
  );
}

const BACKUP_TABLES = ['settings', 'pages', 'posts', 'projects', 'redirects', 'guest_submissions', 'messages', 'subscribers'];

function Backup() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function download() {
    setBusy(true); setMsg('');
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), site: location.origin };
    for (const t of BACKUP_TABLES) {
      const rows: unknown[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db()!.from(t).select('*').range(from, from + 999);
        if (error) { out[t] = { error: error.message }; break; }
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) { out[t] = rows; break; }
      }
    }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lordbismark-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setBusy(false); setMsg('Backup downloaded. Keep it somewhere safe; it contains messages and subscriber emails.');
  }
  return (
    <section class="adm-card">
      <h2>Backup</h2>
      <p class="adm-muted">Download all your content (pages, posts, projects, settings, messages, subscribers) as one file. Images in the media library aren't included.</p>
      <button class="adm-btn primary" disabled={busy} onClick={download}>{busy ? 'Preparing…' : 'Download backup'}</button>
      {msg && <p class="adm-msg ok" style="margin-top:1rem">{msg}</p>}
      <p class="adm-muted adm-small" style="margin-top:.8rem">Automatic weekly backups also run on GitHub (see SETUP.md).</p>
    </section>
  );
}
