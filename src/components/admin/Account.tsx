import { useState } from 'preact/hooks';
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
      <section class="adm-card">
        <h2>Sessions</h2>
        <p class="adm-muted">Sign out of the dashboard on every device, for example after using a shared computer.</p>
        <button class="adm-btn danger" onClick={() => db()!.auth.signOut({ scope: 'global' })}>Sign out everywhere</button>
      </section>
    </div>
  );
}
