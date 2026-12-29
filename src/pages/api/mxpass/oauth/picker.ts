// Google's file picker, for handing MXPass a vault that's already in someone's Google Drive.
//
// MXPass only has the drive.file permission, so it can't see files it didn't create. Picking a file here
// gives MXPass access to that one file. MXPass opens this page (a browser tab, or the phone's browser) with
// its Google sign-in token and a random state in the address's #fragment, which browsers never send to any
// server. When the person picks a vault, only its file ID and name are sent to /picked, where MXPass
// collects them (/pickresult). The token isn't stored or sent anywhere except to Google.
import type { APIRoute } from 'astro';
import { pickerConf } from '../../../../lib/mxpass-oauth';

export const prerender = false;

export const GET: APIRoute = () => {
  const pc = pickerConf();
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const cfg = JSON.stringify(pc ? { key: pc.key, appId: pc.appId } : null).replace(/</g, '\\u003c');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Choose your vault · MXPass</title>
<style>
:root{color-scheme:light dark;--bg:#0f1115;--fg:#e8e6e3;--muted:#a3a19c;--card:#171a21;--line:#2a2e38;--acc:#d9b45f}
@media (prefers-color-scheme:light){:root{--bg:#f6f5f2;--fg:#1b1d21;--muted:#5d6068;--card:#fff;--line:#e3e1dc;--acc:#8a6a1f}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px}
main{max-width:440px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:26px 22px;text-align:center}
h1{font-size:1.2rem;margin:0 0 8px}p{margin:0 0 10px;color:var(--muted)}
button{font:inherit;padding:11px 18px;border-radius:999px;border:0;background:var(--acc);color:#111;font-weight:600;cursor:pointer;margin:6px 4px}
button.ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}small{display:block;margin-top:16px;color:var(--muted);font-size:.8rem}
</style></head><body><main>
<h1 id="t">Opening Google Drive…</h1><p id="m">Pick your MXPass vault (a .kdbx file). MXPass gets access to that file only.</p>
<div id="b"></div><small>MXPass by Markmix Digital</small></main>
<script nonce="${nonce}">
(function () {
  var CFG = ${cfg};
  var q = new URLSearchParams(location.hash.slice(1));
  var state = q.get('state') || '', token = q.get('token') || '';
  history.replaceState(null, '', location.pathname); // the token leaves the address bar
  var $ = function (id) { return document.getElementById(id); };
  function done(title, text, again) {
    $('t').textContent = title; $('m').textContent = text; var b = $('b'); b.textContent = '';
    if (again) { var a = document.createElement('button'); a.textContent = 'Choose again'; a.onclick = open; b.appendChild(a); }
    var c = document.createElement('button'); c.className = again ? 'ghost' : ''; c.textContent = 'Close this page';
    c.onclick = function () { window.close(); setTimeout(function () { $('m').textContent = 'You can close this tab now and go back to MXPass.'; }, 300); };
    b.appendChild(c);
  }
  function send(body) {
    return fetch('/api/mxpass/oauth/picked', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); });
  }
  if (!CFG) return done('Not available yet', 'Choosing files from Google Drive isn\\'t switched on yet. Go back to MXPass.');
  if (!/^gdrive\\.[A-Za-z0-9_-]{32,128}$/.test(state) || token.length < 20) return done('Link not recognised', 'Go back to MXPass and try again.');
  var picker;
  function open() {
    $('t').textContent = 'Choose your vault'; $('b').textContent = '';
    if (picker) { picker.setVisible(true); return; }
    gapi.load('picker', function () {
      var view = new google.picker.DocsView(google.picker.ViewId.DOCS).setIncludeFolders(true).setMode(google.picker.DocsViewMode.LIST);
      picker = new google.picker.PickerBuilder()
        .addView(view)
        .setOAuthToken(token).setDeveloperKey(CFG.key).setAppId(CFG.appId)
        .setTitle('Choose your MXPass vault (.kdbx)')
        .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
        .setCallback(function (d) {
          if (d.action === google.picker.Action.PICKED) {
            var files = (d.docs || []).map(function (x) { return { id: x.id, name: x.name }; });
            var bad = files.filter(function (f) { return !/\\.kdbx$/i.test(f.name); });
            if (bad.length === files.length) return done('That isn\\'t a vault', 'MXPass vaults are .kdbx files. Choose one of those.', true);
            send({ state: state, files: files.filter(function (f) { return /\\.kdbx$/i.test(f.name); }) })
              .then(function () { done('Vault chosen', 'Go back to MXPass: it opens the vault by itself. You can close this page.'); setTimeout(function () { try { window.close(); } catch (e) {} }, 1200); },
                    function () { done('Something went wrong', 'MXPass couldn\\'t be told which vault you picked. Try again.', true); });
          } else if (d.action === google.picker.Action.CANCEL) {
            send({ state: state, cancelled: true }).catch(function () {});
            done('Nothing chosen', 'You can close this page and go back to MXPass.', true);
          }
        }).build();
      picker.setVisible(true);
    });
  }
  var s = document.createElement('script');
  s.src = 'https://apis.google.com/js/api.js'; s.nonce = '${nonce}';
  s.onload = open; s.onerror = function () { done('Couldn\\'t reach Google', 'Check your internet connection and try again.', true); };
  document.head.appendChild(s);
})();
</script></body></html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex',
      // The Picker's API key is limited to this site, which Google checks through the Referer: send only the origin.
      'Referrer-Policy': 'strict-origin',
      'Content-Security-Policy': [
        "default-src 'none'", `script-src 'nonce-${nonce}' 'strict-dynamic' https://apis.google.com https://*.gstatic.com`,
        "style-src 'unsafe-inline' https://*.gstatic.com https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
        "img-src https: data:", "connect-src 'self' https://*.googleapis.com https://*.google.com",
        'frame-src https://docs.google.com https://drive.google.com https://*.google.com https://content.googleapis.com',
        "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
      ].join('; '),
    },
  });
};
