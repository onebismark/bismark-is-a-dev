// Privacy-friendly page-view count: no cookies, no IP stored. Waits until a prerendered page is actually shown.
(function () {
  function send() {
    try {
      var ref = document.referrer ? new URL(document.referrer).hostname : '';
      if (ref === location.hostname) ref = '';
      var body = JSON.stringify({ path: location.pathname, ref: ref });
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' })))) {
        fetch('/api/hit', { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'application/json' } });
      }
    } catch (e) {}
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', send, { once: true });
  else send();
})();
