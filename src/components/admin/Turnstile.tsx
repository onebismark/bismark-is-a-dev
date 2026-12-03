// Cloudflare Turnstile ("Verify you are human") for the sign-in screens.
// Supabase checks the token itself when CAPTCHA protection is on (Authentication → Attack Protection),
// so bots that skip this page and call the login API directly are blocked too.
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

const SITE_KEY = (import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined)?.trim() || '';
export const turnstileOn = !!SITE_KEY;

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
    __lbTurnstile?: Promise<void>;
  }
}

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  window.__lbTurnstile ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { window.__lbTurnstile = undefined; reject(new Error('blocked')); };
    document.head.append(s);
  });
  return window.__lbTurnstile;
}

/**
 * const human = useTurnstile('login');
 * {human.box}  … then pass human.token as captchaToken, and call human.reset() after each try
 * (every token works once).
 */
export function useTurnstile(action: string) {
  const [token, setToken] = useState('');
  const [failed, setFailed] = useState('');
  const id = useRef<string | undefined>(undefined);
  const node = useRef<HTMLDivElement | null>(null);

  // Draw the widget whenever its box appears on screen (also after switching views).
  const attach = useCallback((el: HTMLDivElement | null) => {
    if (id.current) { window.turnstile?.remove(id.current); id.current = undefined; }
    node.current = el;
    setToken('');
    if (!el || !SITE_KEY) return;
    loadScript().then(() => {
      if (node.current !== el || !window.turnstile) return;
      id.current = window.turnstile.render(el, {
        sitekey: SITE_KEY,
        action,
        theme: document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark',
        size: 'flexible',
        appearance: 'always',
        callback: (t: string) => { setToken(t); setFailed(''); },
        'expired-callback': () => setToken(''),
        'timeout-callback': () => setToken(''),
        'error-callback': () => { setToken(''); setFailed('The human check could not load. Refresh the page, or allow challenges.cloudflare.com in any blocker.'); return true; },
      });
    }).catch(() => setFailed('The human check is blocked by this browser or network. Allow challenges.cloudflare.com, then refresh.'));
  }, []);

  useEffect(() => () => { if (id.current) window.turnstile?.remove(id.current); }, []);

  return {
    /** true when a token is ready, or when Turnstile isn't set up */
    ready: !SITE_KEY || !!token,
    token: token || undefined,
    reset: () => { setToken(''); if (id.current) window.turnstile?.reset(id.current); },
    // a plain element (not a component), so the widget isn't rebuilt on every keystroke
    box: SITE_KEY ? (
      <div class="auth-human">
        <div ref={attach} class="auth-human-box" />
        {failed && <p class="adm-msg warn" role="status">{failed}</p>}
      </div>
    ) : null,
  };
}
