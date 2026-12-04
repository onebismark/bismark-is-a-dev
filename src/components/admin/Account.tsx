import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { dashboardUrl } from './hosts';
import { useTurnstile } from './Turnstile';
import { githubOn, GITHUB_LOGIN, connectGitHub, githubIdentity, githubUsername } from './github';
import { reportEvent, checkPassword, sessionIdOf, recoveryApi } from './security';
import { StrengthMeter, newPasswordProblem } from './PasswordBits';

export function Account({ email }: { email: string }) {
  return (
    <div class="adm-cols">
      <PasswordCard email={email} />
      <EmailCard email={email} />
      <SignInMethods />
      <TwoFactor />
      <SignInLog />
      <SessionsCard />
      <IdleCard />
      <Backup />
    </div>
  );
}

type Msg = { kind: 'ok' | 'error' | 'warn'; text: string } | null;

function PasswordCard({ email }: { email: string }) {
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [nonce, setNonce] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [resetSent, setResetSent] = useState(0);
  const human = useTurnstile('dashboard_password');
  const needHuman = () => { if (human.ready) return false; setMsg({ kind: 'warn', text: 'Please complete the “Verify you are human” check first.' }); return true; };

  async function submit(e: Event) {
    e.preventDefault();
    setMsg(null);
    if (!cur) { setMsg({ kind: 'error', text: 'Enter your current password.' }); return; }
    if (needHuman()) return;
    setBusy(true);
    const problem = await newPasswordProblem(pw, pw2);
    if (problem) { setBusy(false); setMsg({ kind: 'error', text: problem }); return; }
    if (pw === cur) { setBusy(false); setMsg({ kind: 'error', text: 'The new password must be different from the current one.' }); return; }
    const ok = await checkPassword(email, cur, human.token);
    human.reset();
    if (!ok) { setBusy(false); setMsg({ kind: 'error', text: 'Your current password is wrong (or the human check expired). Forgot it? Use "Email me a reset link" below.' }); return; }
    const { error } = await db()!.auth.updateUser(nonce ? { password: pw, nonce } : { password: pw });
    if (error && /reauthenticat/i.test(`${error.code} ${error.message}`) && nonce === null) {
      // Supabase's "secure password change" wants an emailed code for older sessions.
      await db()!.auth.reauthenticate();
      setBusy(false); setNonce('');
      setMsg({ kind: 'warn', text: `For your security, we've emailed a code to ${email}. Enter it below and click Update password again.` });
      return;
    }
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: error.message }); return; }
    setCur(''); setPw(''); setPw2(''); setNonce(null);
    setMsg({ kind: 'ok', text: 'Password updated. We emailed you a security notice.' });
    reportEvent('password_changed');
  }

  async function sendReset() {
    if (Date.now() - resetSent < 60_000) { setMsg({ kind: 'warn', text: 'A link was just sent. Wait a minute before asking again.' }); return; }
    if (needHuman()) return;
    setBusy(true);
    const { error } = await db()!.auth.resetPasswordForEmail(email, { redirectTo: dashboardUrl(), captchaToken: human.token });
    setBusy(false);
    human.reset();
    if (error) { setMsg({ kind: 'error', text: /rate|seconds/i.test(error.message) ? 'Too many reset emails. Wait a minute and try again.' : error.message }); return; }
    setResetSent(Date.now());
    setMsg({ kind: 'ok', text: `Reset link sent to ${email}. Check your inbox (and spam). The link works once and expires after an hour.` });
  }

  return (
    <form class="adm-card" onSubmit={submit}>
      <h2>Password</h2>
      <p class="adm-muted adm-small">Signed in as {email}</p>
      <input type="text" autocomplete="username" value={email} hidden readOnly />
      <label class="adm-field"><span>Current password</span><input class="adm-input" type="password" autocomplete="current-password" value={cur} onInput={(e) => setCur(e.currentTarget.value)} /></label>
      <label class="adm-field"><span>New password</span><input class="adm-input" type="password" autocomplete="new-password" value={pw} onInput={(e) => setPw(e.currentTarget.value)} /></label>
      <StrengthMeter pw={pw} />
      <label class="adm-field"><span>Repeat new password</span><input class="adm-input" type="password" autocomplete="new-password" value={pw2} onInput={(e) => setPw2(e.currentTarget.value)} /></label>
      {nonce !== null && (
        <label class="adm-field"><span>Code from the email</span><input class="adm-input" inputMode="numeric" autocomplete="one-time-code" value={nonce} onInput={(e) => setNonce(e.currentTarget.value.trim())} /></label>
      )}
      {human.box}
      <p class="adm-muted adm-small">New passwords are checked against known data breaches. Only a short, anonymous piece of a scrambled version is sent; your password never leaves this page.</p>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <div class="adm-actions">
        <button class="adm-btn primary" disabled={busy} data-save>{busy ? 'Checking…' : 'Update password'}</button>
        <button type="button" class="adm-btn" disabled={busy} onClick={sendReset}>Email me a reset link</button>
      </div>
    </form>
  );
}

function EmailCard({ email }: { email: string }) {
  const [pending, setPending] = useState<string>('');
  const [next, setNext] = useState('');
  const [cur, setCur] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => { db()!.auth.getUser().then(({ data }) => setPending(data.user?.new_email ?? '')); }, []);
  const human = useTurnstile('dashboard_email');

  async function submit(e: Event) {
    e.preventDefault();
    setMsg(null);
    const to = next.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { setMsg({ kind: 'error', text: 'Enter a valid email address.' }); return; }
    if (to === email.toLowerCase()) { setMsg({ kind: 'error', text: "That's already your sign-in email." }); return; }
    if (!human.ready) { setMsg({ kind: 'warn', text: 'Please complete the “Verify you are human” check first.' }); return; }
    setBusy(true);
    const ok = await checkPassword(email, cur, human.token);
    human.reset();
    if (!ok) { setBusy(false); setMsg({ kind: 'error', text: 'Your password is wrong (or the human check expired).' }); return; }
    const { error } = await db()!.auth.updateUser({ email: to }, { emailRedirectTo: dashboardUrl('/account') });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: error.message }); return; }
    setPending(to); setNext(''); setCur('');
    setMsg({ kind: 'ok', text: `Almost done: click the confirmation links sent to ${to} and to ${email}. Until then, keep signing in with ${email}.` });
    reportEvent('email_change_requested');
  }

  return (
    <form class="adm-card" onSubmit={submit}>
      <h2>Sign-in email</h2>
      <p class="adm-muted">You sign in with <strong>{email}</strong>.{pending && <> A change to <strong>{pending}</strong> is waiting for confirmation.</>}</p>
      <label class="adm-field"><span>New email</span><input class="adm-input" type="email" autocomplete="email" value={next} onInput={(e) => setNext(e.currentTarget.value)} /></label>
      <label class="adm-field"><span>Your password</span><input class="adm-input" type="password" autocomplete="current-password" value={cur} onInput={(e) => setCur(e.currentTarget.value)} /></label>
      {human.box}
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <button class="adm-btn" disabled={busy || !next || !cur}>{busy ? 'Sending…' : 'Change email'}</button>
    </form>
  );
}

function SignInMethods() {
  const [user, setUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const load = () => db()!.auth.getUser().then(({ data }) => setUser(data.user));
  useEffect(() => {
    load();
    // just came back from GitHub after connecting?
    if (sessionStorage.getItem('lb-gh-linking')) {
      sessionStorage.removeItem('lb-gh-linking');
      db()!.auth.getUser().then(({ data }) => {
        const name = githubUsername(data.user);
        if (name) { reportEvent('github_connected'); setMsg({ kind: 'ok', text: `GitHub @${name} is connected. You can now use “Continue with GitHub” on the sign-in page.` }); }
      });
    }
  }, []);
  const [skip2fa, setSkip2fa] = useState<boolean | null>(null);
  useEffect(() => {
    db()!.auth.getUser().then(({ data }) => data.user && db()!.from('admins').select('github_login').eq('user_id', data.user.id).maybeSingle()
      .then(({ data: row, error }) => setSkip2fa(error ? null : !!(row as { github_login?: string } | null)?.github_login)));
  }, []);
  async function toggleSkip(on: boolean) {
    setBusy(true); setMsg(null);
    const { error } = await db()!.rpc('set_github_login', { login: on ? GITHUB_LOGIN : '' });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: /function|schema cache/i.test(error.message) ? friendlyError(error.message) : error.message }); return; }
    setSkip2fa(on);
    reportEvent(on ? 'github_skips_2fa_on' : 'github_skips_2fa_off');
    setMsg({ kind: 'ok', text: on ? `Done. “Continue with GitHub” as @${GITHUB_LOGIN} now goes straight in, without the 2FA code. Email and password sign-ins still ask for it.` : 'Done. GitHub sign-ins ask for your 2FA code again.' });
  }
  const gh = githubIdentity(user);
  const name = githubUsername(user);
  const wrong = !!name && name.toLowerCase() !== GITHUB_LOGIN.toLowerCase();

  async function connect() {
    setBusy(true); setMsg(null);
    try { sessionStorage.setItem('lb-gh-linking', '1'); } catch { /* ignore */ }
    const err = await connectGitHub();
    if (err) {
      setBusy(false);
      setMsg({ kind: 'error', text: /manual linking/i.test(err) ? 'Turn on “Allow manual linking” in Supabase → Authentication → Sign In / Providers first (see SETUP.md).' : err });
    }
  }
  async function disconnect() {
    if (!gh || !confirm(`Disconnect GitHub @${name}? You'll sign in with your email and password only.`)) return;
    setBusy(true);
    const { error } = await db()!.auth.unlinkIdentity(gh);
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: error.message }); return; }
    reportEvent('github_disconnected');
    setMsg({ kind: 'ok', text: 'GitHub is disconnected.' });
    load();
  }

  if (!githubOn) return (
    <section class="adm-card">
      <h2>Sign-in methods</h2>
      <p class="adm-muted">You sign in with your email and password.</p>
      <p class="adm-msg warn">GitHub sign-in isn't switched on for this site yet. In Vercel → Settings → Environment Variables, add <code>PUBLIC_GITHUB_LOGIN</code> = your GitHub username, tick <strong>Production</strong>, then redeploy the latest deployment <strong>without</strong> build cache. After that, refresh this page.</p>
    </section>
  );

  return (
    <section class="adm-card">
      <h2>Sign-in methods</h2>
      <p class="adm-muted">Use your GitHub account (<strong>@{GITHUB_LOGIN}</strong> only) as another way in. Two-factor login still applies.</p>
      <ul class="adm-log">
        <li><strong>Email &amp; password</strong><span class="adm-pill published">on</span></li>
        <li>
          <strong>GitHub</strong>
          {gh ? <span class={`adm-pill ${wrong ? 'draft' : 'published'}`}>@{name}</span> : <span class="adm-pill">not connected</span>}
          {wrong && <span class="adm-muted adm-small">This isn't @{GITHUB_LOGIN}: disconnect it.</span>}
        </li>
      </ul>
      {gh && !wrong && skip2fa !== null && (
        <label class="adm-check">
          <input type="checkbox" checked={skip2fa} disabled={busy} onChange={(e) => toggleSkip(e.currentTarget.checked)} />
          Skip the 2FA code when I use “Continue with GitHub”
        </label>
      )}
      {gh && skip2fa && <p class="adm-muted adm-small">Keep two-factor login turned on <strong>in your GitHub account</strong> (GitHub → Settings → Password and authentication): GitHub is now your second step.</p>}
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      {gh
        ? <button class="adm-btn danger" disabled={busy} onClick={disconnect}>Disconnect GitHub</button>
        : <button class="adm-btn primary" disabled={busy} onClick={connect}>{busy ? 'Opening GitHub…' : 'Connect GitHub'}</button>}
    </section>
  );
}

interface LogRow { id: number; event: string; device: string; city: string; country: string; session_id: string | null; created_at: string }
const EVENT_TEXT: Record<string, string> = {
  sign_in: 'Signed in', password_changed: 'Password changed', email_change_requested: 'Email change requested', mfa_enabled: '2FA turned on',
  mfa_disabled: '2FA turned off', github_connected: 'GitHub connected', github_disconnected: 'GitHub disconnected', github_skips_2fa_on: 'GitHub sign-in set to skip 2FA', github_skips_2fa_off: 'GitHub sign-in asks for 2FA again', backup_codes_created: 'Backup codes created', recovery_code_used: 'Backup code used', signed_out_everywhere: 'Signed out everywhere', signed_out_others: 'Signed out other devices',
};

function SignInLog() {
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [err, setErr] = useState('');
  const [me, setMe] = useState('');
  useEffect(() => {
    db()!.auth.getSession().then(({ data }) => setMe(sessionIdOf(data.session?.access_token)));
    db()!.from('security_events').select('*').order('created_at', { ascending: false }).limit(25).then(({ data, error }) => {
      if (error) setErr(friendlyError(error.message));
      setRows((data as LogRow[]) ?? []);
    });
  }, []);
  return (
    <section class="adm-card">
      <h2>Recent activity</h2>
      <p class="adm-muted adm-small">Sign-ins and security changes on your account. Locations are approximate (city level) and no IP addresses are kept. You get an email for sign-ins from a new device or country.</p>
      {err ? <p class="adm-msg error">{err}</p> : rows === null ? <p class="adm-muted">Loading…</p> : rows.length === 0 ? <p class="adm-muted">Nothing yet. Your next sign-in will appear here.</p> : (
        <ul class="adm-log">
          {rows.map((r) => (
            <li class={r.event === 'mfa_disabled' || r.event === 'recovery_code_used' ? 'warn' : ''}>
              <strong>{EVENT_TEXT[r.event] ?? r.event}</strong>
              {r.session_id && r.session_id === me && <span class="adm-pill published">this device</span>}
              <span class="adm-muted adm-small">{r.device || 'Unknown device'}{r.city || r.country ? ` · ${[r.city, r.country].filter(Boolean).join(', ')}` : ''} · {fmtDate(r.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SessionsCard() {
  const [msg, setMsg] = useState<Msg>(null);
  async function others() {
    if (!confirm('Sign out the dashboard on every other phone, tablet and computer? This one stays signed in.')) return;
    const { error } = await db()!.auth.signOut({ scope: 'others' });
    if (error) { setMsg({ kind: 'error', text: error.message }); return; }
    reportEvent('signed_out_others');
    setMsg({ kind: 'ok', text: 'Other devices are signed out. They will need your password (and 2FA code) again.' });
  }
  async function everywhere() {
    if (!confirm('Sign out everywhere, including this device?')) return;
    await reportEvent('signed_out_everywhere');
    await db()!.auth.signOut({ scope: 'global' });
  }
  return (
    <section class="adm-card">
      <h2>Devices</h2>
      <p class="adm-muted">Lost a phone, or used a shared computer? Sign the dashboard out there.</p>
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <div class="adm-actions">
        <button class="adm-btn" onClick={others}>Sign out other devices</button>
        <button class="adm-btn danger" onClick={everywhere}>Sign out everywhere</button>
      </div>
    </section>
  );
}

export const IDLE_OPTIONS = [0, 15, 30, 60, 240];
function IdleCard() {
  const [mins, setMins] = useState<number | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => { db()!.auth.getUser().then(({ data }) => setMins(Number(data.user?.user_metadata?.idle_minutes ?? 60))); }, []);
  async function change(v: number) {
    setMins(v);
    const { error } = await db()!.auth.updateUser({ data: { idle_minutes: v } });
    setMsg(error ? { kind: 'error', text: error.message } : { kind: 'ok', text: v ? `Saved. You'll be signed out after ${v >= 60 ? `${v / 60} hour${v > 60 ? 's' : ''}` : `${v} minutes`} without activity, on every device.` : 'Saved. You stay signed in until you sign out.' });
    window.dispatchEvent(new CustomEvent('lb-idle-change', { detail: v }));
  }
  return (
    <section class="adm-card">
      <h2>Auto sign-out</h2>
      <p class="adm-muted">Sign out automatically when the dashboard isn't used for a while. Typing, clicking and scrolling all count as use, and a warning appears a minute before. Unsaved post and page edits are kept on this device.</p>
      {mins === null ? <p class="adm-muted">Loading…</p> : (
        <label class="adm-field"><span>Sign out after</span>
          <select class="adm-input" value={String(mins)} onChange={(e) => change(Number(e.currentTarget.value))}>
            {IDLE_OPTIONS.map((v) => <option value={String(v)}>{v === 0 ? 'Never' : v >= 60 ? `${v / 60} hour${v > 60 ? 's' : ''} of inactivity` : `${v} minutes of inactivity`}</option>)}
          </select>
        </label>
      )}
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
    </section>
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
    setEnroll(null); setCode(''); setMsg({ kind: 'ok', text: 'Two-factor login is on. Now create backup codes below, so a lost phone never locks you out.' }); load();
    reportEvent('mfa_enabled');
  }
  async function disable() {
    if (!factorId || !confirm('Turn off two-factor login?')) return;
    const { error } = await db()!.auth.mfa.unenroll({ factorId });
    setMsg(error ? { kind: 'error', text: error.message } : { kind: 'ok', text: 'Two-factor login is off.' });
    if (!error) reportEvent('mfa_disabled');
    load();
  }

  return (
    <section class="adm-card">
      <h2>Two-factor login</h2>
      {factorId === undefined ? <p class="adm-muted">Loading…</p> : factorId ? (
        <>
          <p class="adm-muted"><span class="adm-pill published">on</span> Signing in needs your password and a code from your authenticator app.</p>
          <BackupCodes />
          <button class="adm-btn danger" onClick={disable}>Turn off two-factor login</button>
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

function BackupCodes() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => { recoveryApi('status').then(({ ok, data }) => (ok ? setRemaining(data.remaining) : setErr(friendlyError(data.error)))); }, []);

  async function generate() {
    if (remaining && !confirm('Make new backup codes? Your old ones will stop working.')) return;
    setBusy(true); setErr('');
    const { ok, data } = await recoveryApi('generate');
    setBusy(false);
    if (!ok) { setErr(friendlyError(data.error)); return; }
    setCodes(data.codes); setRemaining(data.codes.length);
  }
  const text = () => `Backup codes for the lordbismark.me dashboard (each works once)\nCreated ${new Date().toLocaleString()}\n\n${codes!.join('\n')}\n`;

  return (
    <div class="adm-backup-codes">
      <span class="adm-label">Backup codes</span>
      {codes ? (
        <>
          <p class="adm-msg warn">Save these now: they won't be shown again. Each code works once if you lose your authenticator.</p>
          <ol class="adm-codes">{codes.map((c) => <li><code>{c}</code></li>)}</ol>
          <div class="adm-actions">
            <button class="adm-btn sm" onClick={async () => { await navigator.clipboard.writeText(text()); setCopied(true); }}>{copied ? 'Copied ✓' : 'Copy'}</button>
            <button class="adm-btn sm" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text()], { type: 'text/plain' })); a.download = 'lordbismark-backup-codes.txt'; a.click(); }}>Download</button>
            <button class="adm-btn sm" onClick={() => setCodes(null)}>I've saved them</button>
          </div>
        </>
      ) : (
        <>
          <p class="adm-muted adm-small">
            {remaining === null ? 'Checking…' : remaining === 0 ? "You don't have backup codes. Without them, losing your phone means losing access." : `${remaining} unused code${remaining === 1 ? '' : 's'} left.`}
          </p>
          <button class="adm-btn sm primary" disabled={busy} onClick={generate}>{busy ? 'Creating…' : remaining ? 'Make new codes' : 'Create backup codes'}</button>
        </>
      )}
      {err && <p class="adm-msg error">{err}</p>}
    </div>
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
