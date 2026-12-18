/*! Loading bar: a thin line at the top of the page that shows something is happening
 * after you click a link, submit a form, or while the app is busy.
 * Colour: <script src="…/loadbar.js" data-color="#6C63FF"></script>, or a CSS variable
 * such as data-color="--accent" to follow the site's theme. When bundled as a module, set the
 * colour with <meta name="loadbar-color" content="--accent">.
 * In app code: LoadBar.start(); LoadBar.done(); or LoadBar.track(promise).
 * Uses only inline style properties, so it works with a strict Content-Security-Policy. */
(function () {
  'use strict';
  if (window.LoadBar) return;
  var me = document.currentScript;
  var meta = document.querySelector('meta[name="loadbar-color"]');
  var color = (me && me.getAttribute('data-color')) || (meta && meta.content) || '#6C63FF';
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bar = null, value = 0, busy = 0, trickle = null, showTimer = null, hideTimer = null;

  function paint() {
    var c = color;
    if (c.indexOf('--') === 0) c = getComputedStyle(document.documentElement).getPropertyValue(c).trim() || '#6C63FF';
    bar.style.background = c;
    bar.style.boxShadow = '0 0 10px ' + c + ', 0 0 4px ' + c;
  }
  function el() {
    if (bar) return bar;
    bar = document.createElement('div');
    bar.setAttribute('aria-hidden', 'true');
    var s = bar.style;
    s.position = 'fixed'; s.top = '0'; s.left = '0'; s.height = '3px'; s.width = '100%';
    s.zIndex = '2147483647'; s.pointerEvents = 'none';
    s.transformOrigin = '0 50%'; s.transform = 'scaleX(0)'; s.opacity = '0';
    s.transition = still ? 'opacity .2s' : 'transform .25s ease, opacity .3s ease';
    (document.body || document.documentElement).appendChild(bar);
    return bar;
  }
  function set(v) { value = v; el().style.transform = 'scaleX(' + v + ')'; }
  function show() {
    clearTimeout(hideTimer);
    var b = el();
    paint();
    b.style.opacity = '1';
    if (value === 0) set(still ? 0.6 : 0.08);
    clearInterval(trickle);
    if (!still) trickle = setInterval(function () {
      // Moves quickly at first, then slower and slower, never quite reaching the end.
      if (value < 0.9) set(value + (0.9 - value) * (value < 0.4 ? 0.12 : 0.05));
    }, 220);
  }
  function start() {
    busy++;
    if (busy > 1) return;
    clearTimeout(showTimer);
    // Wait a moment: fast pages and actions never show the bar at all.
    showTimer = setTimeout(show, 120);
  }
  function done(all) {
    busy = all ? 0 : Math.max(0, busy - 1);
    if (busy) return;
    clearTimeout(showTimer);
    clearInterval(trickle);
    if (!bar || bar.style.opacity === '0') { value = 0; return; }
    set(1);
    hideTimer = setTimeout(function () {
      bar.style.opacity = '0';
      setTimeout(function () { if (!busy) { bar.style.transition = 'none'; set(0); bar.offsetWidth; bar.style.transition = still ? 'opacity .2s' : 'transform .25s ease, opacity .3s ease'; } }, 320);
    }, 180);
  }
  function track(p) {
    start();
    return Promise.resolve(p).then(function (v) { done(); return v; }, function (e) { done(); throw e; });
  }
  window.LoadBar = { start: start, done: done, track: track };

  // Same-tab links and plain form submits: show the bar until the next page loads.
  function navigating(ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
    if (!a) return false;
    if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return false;
    if (a.hasAttribute('download') || (a.target && a.target !== '_self')) return false;
    var href = a.getAttribute('href') || '';
    if (/^(#|javascript:|mailto:|tel:|sms:|blob:|data:)/i.test(href)) return false;
    var url;
    try { url = new URL(a.href, location.href); } catch (e) { return false; }
    if (!/^https?:$/.test(url.protocol)) return false;
    // Only the hash changes: no new page is loaded.
    if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search && url.hash) return false;
    return true;
  }
  var navTimer = null;
  function startNav() {
    if (navTimer) return;
    start();
    // If no new page arrives (a file download, a cancelled load), stop after a while.
    navTimer = setTimeout(function () { navTimer = null; done(); }, 15000);
  }
  document.addEventListener('click', function (ev) {
    if (!navigating(ev)) return;
    // Let the page's own handlers run first; if one stops the navigation, do nothing.
    setTimeout(function () { if (!ev.defaultPrevented) startNav(); }, 0);
  });
  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (f && f.target && f.target !== '_self') return;
    setTimeout(function () { if (!ev.defaultPrevented) startNav(); }, 0);
  });
  window.LoadBar.navigate = startNav;
  // Coming back with the Back button shows the old page from memory: clear the bar.
  window.addEventListener('pageshow', function () { clearTimeout(navTimer); navTimer = null; done(true); });
  window.addEventListener('pagehide', function () { clearInterval(trickle); });
})();
