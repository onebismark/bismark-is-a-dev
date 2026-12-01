import { useState } from 'preact/hooks';
import { db } from './db';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await db()!.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setMsg({ kind: 'error', text: error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message });
  }

  async function forgot() {
    if (!email.trim()) { setMsg({ kind: 'error', text: 'Enter your email first, then click "Forgot password".' }); return; }
    setBusy(true);
    const { error } = await db()!.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}${location.pathname}` });
    setBusy(false);
    setMsg(error ? { kind: 'error', text: error.message } : { kind: 'ok', text: 'If that email has an account, a reset link is on its way.' });
  }

  return (
    <div class="adm-center">
      <form class="adm-card adm-narrow" onSubmit={submit}>
        <a class="adm-brand" href="/"><span class="brand-mark" aria-hidden="true">⬡</span> Markmix <em>CMS</em></a>
        <h1>Sign in</h1>
        <label class="adm-field">
          <span>Email</span>
          <input class="adm-input" type="email" autocomplete="username" required value={email} onInput={(e) => setEmail(e.currentTarget.value)} />
        </label>
        <label class="adm-field">
          <span>Password</span>
          <input class="adm-input" type="password" autocomplete="current-password" required value={password} onInput={(e) => setPassword(e.currentTarget.value)} />
        </label>
        {msg && <p class={`adm-msg ${msg.kind}`} role="alert">{msg.text}</p>}
        <button class="adm-btn primary wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" class="adm-link" onClick={forgot} disabled={busy}>Forgot password?</button>
      </form>
    </div>
  );
}

export function SetPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  async function submit(e: Event) {
    e.preventDefault();
    if (pw.length < 10) { setMsg('Use at least 10 characters.'); return; }
    const { error } = await db()!.auth.updateUser({ password: pw });
    if (error) setMsg(error.message); else onDone();
  }
  return (
    <div class="adm-center">
      <form class="adm-card adm-narrow" onSubmit={submit}>
        <h1>Choose a new password</h1>
        <label class="adm-field"><span>New password</span>
          <input class="adm-input" type="password" autocomplete="new-password" required value={pw} onInput={(e) => setPw(e.currentTarget.value)} />
        </label>
        {msg && <p class="adm-msg error" role="alert">{msg}</p>}
        <button class="adm-btn primary wide">Save password</button>
      </form>
    </div>
  );
}

/** Second login step when two-factor is on: the 6-digit code from the authenticator app. */
export function MfaChallenge({ onDone, email }: { onDone: () => void; email?: string }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true); setMsg('');
    const { data: factors, error: fe } = await db()!.auth.mfa.listFactors();
    const factor = factors?.totp?.find((f) => f.status === 'verified');
    if (fe || !factor) { setBusy(false); setMsg(fe?.message ?? 'No authenticator found for this account.'); return; }
    const { error } = await db()!.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.replace(/\s/g, '') });
    setBusy(false);
    if (error) { setMsg(error.message.includes('Invalid') ? 'That code is wrong or expired. Try the newest one.' : error.message); return; }
    onDone();
  }
  return (
    <div class="adm-center">
      <form class="adm-card adm-narrow" onSubmit={submit}>
        <h1>Two-factor check</h1>
        <p class="adm-muted">Enter the 6-digit code from your authenticator app{email ? ` for ${email}` : ''}.</p>
        <label class="adm-field"><span>Code</span>
          <input class="adm-input lg" inputMode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required value={code} onInput={(e) => setCode(e.currentTarget.value)} autoFocus />
        </label>
        {msg && <p class="adm-msg error" role="alert">{msg}</p>}
        <button class="adm-btn primary wide" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</button>
        <button type="button" class="adm-link" onClick={() => db()!.auth.signOut()}>Sign out</button>
      </form>
    </div>
  );
}
