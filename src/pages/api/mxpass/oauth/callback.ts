// The provider sends the person here after they sign in (the "redirect URI" registered with each provider).
// The one-time code is parked for MXPass to collect, and the person is told to go back to MXPass.
import type { APIRoute } from 'astro';
import { serviceClient } from '../../../../lib/supabase';
import { sha256hex, stateProvider } from '../../../../lib/mxpass-oauth';

export const prerender = false;

const NAMES = { gdrive: 'Google Drive', dropbox: 'Dropbox', onedrive: 'OneDrive' } as const;

function page(ok: boolean, title: string, text: string) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${title} · MXPass</title>
<style>
:root{color-scheme:light dark;--bg:#0f1115;--fg:#e8e6e3;--muted:#a3a19c;--card:#171a21;--line:#2a2e38;--acc:${ok ? '#3fb27f' : '#e5774b'}}
@media (prefers-color-scheme:light){:root{--bg:#f6f5f2;--fg:#1b1d21;--muted:#5d6068;--card:#fff;--line:#e3e1dc}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px}
main{max-width:420px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:28px 24px;text-align:center}
.dot{width:54px;height:54px;border-radius:50%;margin:0 auto 14px;display:grid;place-items:center;background:color-mix(in srgb,var(--acc) 18%,transparent);color:var(--acc);font-size:28px;font-weight:700}
h1{font-size:1.25rem;margin:0 0 8px}button{font:inherit;margin-top:14px;padding:11px 20px;border-radius:999px;border:0;background:var(--acc);color:#111;font-weight:600;cursor:pointer}p{margin:0 0 6px;color:var(--muted)}small{display:block;margin-top:18px;color:var(--muted);font-size:.8rem}
</style></head><body><main><div class="dot" aria-hidden="true">${ok ? '✓' : '!'}</div><h1>${title}</h1><p>${text}</p><button id="c" type="button">Close this page</button><small>MXPass by Markmix Digital</small></main>
<script>
var c=document.getElementById('c');
c.onclick=function(){window.close();setTimeout(function(){c.hidden=true;document.querySelector('p').textContent='You can close this tab now and go back to MXPass.'},300)};
setTimeout(function(){try{window.close()}catch(e){}},${ok ? 1500 : 60000});
</script></body></html>`;
  return new Response(html, {
    status: ok ? 200 : 400,
    headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}

export const GET: APIRoute = async ({ url }) => {
  const state = url.searchParams.get('state') || '';
  const p = stateProvider(state);
  if (!p) return page(false, 'Sign-in link not recognised', 'Go back to MXPass and try connecting again.');
  const code = url.searchParams.get('code');
  const err = url.searchParams.get('error_description') || url.searchParams.get('error');
  const db = serviceClient();
  if (!db) return page(false, 'Something went wrong', 'MXPass could not finish signing in. Please try again later.');
  // Tidy up anything older than 10 minutes.
  await db.from('mxpass_oauth').delete().lt('created_at', new Date(Date.now() - 10 * 60_000).toISOString());
  const { error } = await db.from('mxpass_oauth').upsert({
    state_hash: await sha256hex(state), provider: p, code: code ? code.slice(0, 4096) : null,
    error: code ? null : String(err || 'Sign-in was cancelled.').slice(0, 300),
  });
  if (error) {
    console.error('[mxpass-oauth] park', error.message);
    return page(false, 'Something went wrong', 'MXPass could not finish signing in. Please try again.');
  }
  if (!code) return page(false, 'Sign-in cancelled', `${NAMES[p]} wasn't connected. You can close this page and go back to MXPass.`);
  return page(true, `${NAMES[p]} connected`, 'You can close this page and go back to MXPass. It will finish connecting by itself.');
};
