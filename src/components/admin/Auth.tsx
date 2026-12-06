import { useEffect, useRef, useState } from 'preact/hooks';
import { db } from './db';
import { recoveryApi, reportEvent } from './security';
import { StrengthMeter, newPasswordProblem } from './PasswordBits';
import { dashboardUrl, dashboardPath, siteUrl, sectionPath } from './hosts';
import { useTurnstile } from './Turnstile';
import { githubOn, signInWithGitHub, takeGitHubNotice } from './github';

/* ── Shared sign-in shell: brand panel + form, responsive from 280px phones to big screens ── */

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('theme', next); } catch { /* ignore */ }
}

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener('online', on); addEventListener('offline', off);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);
  return online;
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function AuthShell({ children, step }: { children: preact.ComponentChildren; step?: string }) {
  const online = useOnline();
  return (
    <div class="auth">
      <aside class="auth-side" aria-hidden="true">
        <div class="auth-side-in">
          <span class="auth-logo"><span class="brand-mark">L</span> Lord <em>Bismark</em></span>
          <div class="auth-hello">
            <img src="/profile-pic.webp" alt="" width="88" height="88" class="auth-avatar" />
            <p class="auth-kicker">{greeting()}</p>
            <p class="auth-big">Everything on <span>lordbismark.me</span>, in one place.</p>
          </div>
          <ul class="auth-points">
            <li>Pages, posts and photos</li>
            <li>Messages and comments</li>
            <li>Markmix Digital, one switch away</li>
            <li>Protected with two-factor login</li>
          </ul>
        </div>
      </aside>
      <main class="auth-main">
        <header class="auth-top">
          <a class="auth-back" href={siteUrl('/')}><span aria-hidden="true">←</span> lordbismark.me</a>
          <button type="button" class="icon-btn" aria-label="Switch light or dark mode" onClick={toggleTheme}>◐</button>
        </header>
        <div class="auth-box">
          <span class="auth-logo auth-logo-sm" aria-hidden="true"><span class="brand-mark">L</span> Lord <em>Bismark</em></span>
          {step && <p class="auth-step">{step}</p>}
          {!online && <p class="adm-msg warn" role="status">You're offline. Check your connection, then try again.</p>}
          {children}
        </div>
        <p class="auth-foot">Private area · <a href={siteUrl('/privacy')}>Privacy</a></p>
      </main>
    </div>
  );
}

const Spinner = () => <span class="auth-spin" aria-hidden="true" />;

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Wrong email or password.';
  if (/captcha/i.test(message)) return 'The human check failed or expired. Tick it again, then retry.';
  if (/email not confirmed/i.test(message)) return 'This email isn’t confirmed yet. Check your inbox for the confirmation link.';
  if (/rate|too many|seconds/i.test(message)) return 'Too many attempts. Wait a minute and try again.';
  if (/fetch|network|load failed/i.test(message)) return 'Can’t reach the server. Check your connection and try again.';
  if (/signups not allowed|user not found/i.test(message)) return 'There’s no dashboard account for that email.';
  return message;
}

const EMAIL_KEY = 'lb-login-email';
const LOCK_KEY = 'lb-login-lock';

export function Login() {
  const [view, setView] = useState<'password' | 'link' | 'forgot' | 'sent'>('password');
  const [email, setEmail] = useState(() => { try { return localStorage.getItem(EMAIL_KEY) ?? ''; } catch { return ''; } });
  const [remember, setRemember] = useState(() => { try { return localStorage.getItem('lb-login-remember') !== '0'; } catch { return true; } });
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentText, setSentText] = useState('');
  const [fails, setFails] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(() => { try { return Number(sessionStorage.getItem(LOCK_KEY)) || 0; } catch { return 0; } });
  const [now, setNow] = useState(Date.now());
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok' | 'warn'; text: string } | null>(() => {
    try {
      const m = sessionStorage.getItem('lb-idle-signed-out');
      const gh = takeGitHubNotice();
      if (gh) return { kind: 'error', text: gh };
      if (m) { sessionStorage.removeItem('lb-idle-signed-out'); return { kind: 'ok', text: `You were signed out after ${Number(m) >= 60 ? `${Number(m) / 60} hour${Number(m) > 60 ? 's' : ''}` : `${m} minutes`} without activity. Unsaved edits are kept on this device.` }; }
    } catch { /* ignore */ }
    return null;
  });
  const human = useTurnstile('dashboard_login');
  const pwRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // focus the first empty field
  useEffect(() => { (email && view === 'password' ? pwRef : emailRef).current?.focus(); }, [view]);
  // countdown while locked
  const waitS = Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  useEffect(() => { if (!waitS) return; const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [waitS > 0]);

  const keepEmail = (v: string) => { try { remember ? localStorage.setItem(EMAIL_KEY, v) : localStorage.removeItem(EMAIL_KEY); } catch { /* ignore */ } };
  const capsCheck = (e: KeyboardEvent) => setCaps(!!e.getModifierState?.('CapsLock'));
  const go = (v: typeof view) => { setView(v); setMsg(null); };
  const needHuman = () => { if (human.ready) return false; setMsg({ kind: 'warn', text: 'Please complete the “Verify you are human” check first.' }); return true; };

  async function signIn(e: Event) {
    e.preventDefault();
    if (waitS || needHuman()) return;
    setBusy(true); setMsg(null);
    const { error } = await db()!.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: human.token } });
    setBusy(false);
    human.reset(); // each check works once
    if (!error) { keepEmail(email.trim()); return; }
    if (/captcha/i.test(error.message)) { setMsg({ kind: 'error', text: friendly(error.message) }); return; }
    const n = fails + 1;
    setFails(n);
    setPassword('');
    pwRef.current?.focus();
    if (n >= 5) {
      const until = Date.now() + 30_000 * 2 ** Math.min(n - 5, 4); // 30s, 1m, 2m… after repeated misses
      setLockedUntil(until); setNow(Date.now());
      try { sessionStorage.setItem(LOCK_KEY, String(until)); } catch { /* ignore */ }
      setMsg({ kind: 'error', text: `${friendly(error.message)} Too many tries: wait a moment, or use “Email me a sign-in link”.` });
    } else setMsg({ kind: 'error', text: friendly(error.message) + (n >= 3 ? ` (${5 - n} ${5 - n === 1 ? 'try' : 'tries'} left before a short pause)` : '') });
  }

  async function sendLink(e: Event) {
    e.preventDefault();
    if (needHuman()) return;
    setBusy(true); setMsg(null);
    const { error } = await db()!.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: dashboardUrl(), captchaToken: human.token } });
    setBusy(false);
    human.reset();
    if (error) { setMsg({ kind: 'error', text: friendly(error.message) }); return; }
    keepEmail(email.trim());
    setSentText(`We sent a sign-in link to ${email.trim()}. Open it on this device to sign in. It works once and expires after an hour.`);
    setView('sent');
  }

  async function sendReset(e: Event) {
    e.preventDefault();
    if (needHuman()) return;
    setBusy(true); setMsg(null);
    const { error } = await db()!.auth.resetPasswordForEmail(email.trim(), { redirectTo: dashboardUrl(), captchaToken: human.token });
    setBusy(false);
    human.reset();
    if (error) { setMsg({ kind: 'error', text: friendly(error.message) }); return; }
    setSentText(`If ${email.trim()} has an account, a reset link is on its way. It works once and expires after an hour.`);
    setView('sent');
  }

  const emailField = (
    <label class="adm-field">
      <span>Email</span>
      <input ref={emailRef} class="adm-input" type="email" name="email" autocomplete="username" inputMode="email" autocapitalize="none" spellcheck={false} required
        value={email} onInput={(e) => setEmail(e.currentTarget.value)} />
    </label>
  );
  const notice = msg && <p class={`adm-msg ${msg.kind}`} role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}</p>;

  if (view === 'sent') return (
    <AuthShell step="Check your email">
      <div class="auth-sent" role="status">
        <span class="auth-mail" aria-hidden="true">✉</span>
        <h1>Check your inbox</h1>
        <p class="adm-muted">{sentText} Not there? Look in spam or promotions.</p>
      </div>
      <button type="button" class="adm-btn wide" onClick={() => go('password')}>Back to sign in</button>
    </AuthShell>
  );

  if (view === 'link' || view === 'forgot') return (
    <AuthShell>
      <form class="auth-form" onSubmit={view === 'link' ? sendLink : sendReset} noValidate={false}>
        <h1>{view === 'link' ? 'Sign in with an email link' : 'Reset your password'}</h1>
        <p class="adm-muted">{view === 'link'
          ? 'No password needed: we’ll email you a one-time link. Two-factor login still applies.'
          : 'Enter your email and we’ll send a link to choose a new password.'}</p>
        {emailField}
        {human.box}
        {notice}
        <button class="adm-btn primary wide" disabled={busy || !email.trim()}>{busy ? <><Spinner /> Sending…</> : view === 'link' ? 'Email me a sign-in link' : 'Send reset link'}</button>
        <button type="button" class="adm-link auth-center-link" onClick={() => go('password')}>← Back to password sign-in</button>
      </form>
    </AuthShell>
  );

  return (
    <AuthShell>
      <form class="auth-form" onSubmit={signIn}>
        <h1>Sign in</h1>
        <p class="adm-muted">Welcome back. Sign in to manage your site.</p>
        {emailField}
        <div class="adm-field">
          <span class="auth-label-row"><label for="auth-pw">Password</label><button type="button" class="adm-link" onClick={() => go('forgot')}>Forgot password?</button></span>
          <div class="auth-pw">
            <input id="auth-pw" ref={pwRef} class="adm-input" type={(show ? 'text' : 'password') as 'text'} name="password" autocomplete="current-password" required
              value={password} onInput={(e) => setPassword(e.currentTarget.value)} onKeyUp={capsCheck} onKeyDown={capsCheck} onBlur={() => setCaps(false)}
              aria-describedby={caps ? 'auth-caps' : undefined} />
            <button type="button" class="auth-eye" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => { setShow(!show); pwRef.current?.focus(); }}>
              {show
                ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /></svg>
                : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>}
            </button>
          </div>
          {caps && <small id="auth-caps" class="auth-caps" role="status">⇪ Caps Lock is on</small>}
        </div>
        <label class="adm-check auth-remember">
          <input type="checkbox" checked={remember} onChange={(e) => { const on = e.currentTarget.checked; setRemember(on); try { localStorage.setItem('lb-login-remember', on ? '1' : '0'); if (!on) localStorage.removeItem(EMAIL_KEY); } catch { /* ignore */ } }} />
          Remember my email on this device
        </label>
        {human.box}
        {notice}
        <button class="adm-btn primary wide" disabled={busy || waitS > 0}>
          {busy ? <><Spinner /> Signing in…</> : waitS ? `Try again in ${waitS}s` : 'Sign in'}
        </button>
        <div class="auth-or"><span>or</span></div>
        {githubOn && (
          <button type="button" class="adm-btn wide auth-github" disabled={busy} onClick={async () => {
            setBusy(true); setMsg(null);
            const err = await signInWithGitHub();
            if (err) { setBusy(false); setMsg({ kind: 'error', text: friendly(err) }); }
          }}>
            <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
            Continue with GitHub
          </button>
        )}
        <button type="button" class="adm-btn wide" onClick={() => go('link')} disabled={busy}>Email me a sign-in link</button>
      </form>
    </AuthShell>
  );
}

export function SetPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true); setMsg('');
    const problem = await newPasswordProblem(pw, pw2);
    if (problem) { setBusy(false); setMsg(problem); return; }
    const { error } = await db()!.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    reportEvent('password_changed');
    history.replaceState(null, '', dashboardPath());
    onDone();
  }
  return (
    <AuthShell step="Password reset">
      <form class="auth-form" onSubmit={submit}>
        <h1>Choose a new password</h1>
        <p class="adm-muted">Use 10 or more characters. A few random words work well.</p>
        <label class="adm-field"><span>New password</span>
          <input class="adm-input" type="password" autocomplete="new-password" required value={pw} onInput={(e) => setPw(e.currentTarget.value)} />
        </label>
        <StrengthMeter pw={pw} />
        <label class="adm-field"><span>Repeat new password</span>
          <input class="adm-input" type="password" autocomplete="new-password" required value={pw2} onInput={(e) => setPw2(e.currentTarget.value)} />
        </label>
        {msg && <p class="adm-msg error" role="alert">{msg}</p>}
        <button class="adm-btn primary wide" disabled={busy}>{busy ? <><Spinner /> Checking…</> : 'Save password'}</button>
      </form>
    </AuthShell>
  );
}

/** Second login step when two-factor is on: the 6-digit code from the authenticator app. */
export function MfaChallenge({ onDone, email }: { onDone: () => void; email?: string }) {
  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  // the moment 6 digits are typed or pasted, check them
  useEffect(() => { if (!useBackup && /^\d{6}$/.test(code.replace(/\s/g, '')) && !busy) formRef.current?.requestSubmit(); }, [code]);
  async function submit(e: Event) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg('');
    if (useBackup) {
      const { ok, data } = await recoveryApi('use', code);
      if (!ok) { setBusy(false); setMsg(data.error || 'That code did not work.'); return; }
      await db()!.auth.refreshSession();
      setBusy(false);
      alert('You are in. Your lost authenticator was removed and two-factor login is now OFF. Open Account and set it up again on your new phone.');
      history.replaceState(null, '', sectionPath('account'));
      onDone();
      return;
    }
    const { data: factors, error: fe } = await db()!.auth.mfa.listFactors();
    const factor = factors?.totp?.find((f) => f.status === 'verified');
    if (fe || !factor) { setBusy(false); setMsg(fe?.message ?? 'No authenticator found for this account.'); return; }
    const { error } = await db()!.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.replace(/\s/g, '') });
    setBusy(false);
    if (error) { setCode(''); setMsg(error.message.includes('Invalid') ? 'That code is wrong or expired. Try the newest one.' : friendly(error.message)); return; }
    onDone();
  }
  return (
    <AuthShell step="Step 2 of 2">
      <form class="auth-form" ref={formRef} onSubmit={submit}>
        <h1>Two-factor check</h1>
        {useBackup
          ? <p class="adm-muted">Enter one of your backup codes (like <code>ABCDE-23456</code>). It removes the lost authenticator so you can set up a new one.</p>
          : <p class="adm-muted">Enter the 6-digit code from your authenticator app{email ? ` for ${email}` : ''}.</p>}
        <label class="adm-field"><span>{useBackup ? 'Backup code' : 'Code'}</span>
          {useBackup
            ? <input key="b" class="adm-input lg" autocomplete="off" autocapitalize="characters" spellcheck={false} maxLength={14} required value={code} onInput={(e) => setCode(e.currentTarget.value)} autoFocus />
            : <input key="t" class="adm-input lg auth-otp" inputMode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required placeholder="••••••" value={code} onInput={(e) => setCode(e.currentTarget.value.replace(/[^\d ]/g, ''))} autoFocus />}
        </label>
        {msg && <p class="adm-msg error" role="alert">{msg}</p>}
        <button class="adm-btn primary wide" disabled={busy}>{busy ? <><Spinner /> Checking…</> : 'Verify'}</button>
        <div class="auth-links">
          <button type="button" class="adm-link" onClick={() => { setUseBackup(!useBackup); setCode(''); setMsg(''); }}>{useBackup ? 'Use my authenticator app instead' : 'Lost your phone? Use a backup code'}</button>
          <button type="button" class="adm-link" onClick={() => db()!.auth.signOut()}>Use a different account</button>
        </div>
      </form>
    </AuthShell>
  );
}
