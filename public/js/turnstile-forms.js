// Spam protection (Cloudflare Turnstile) for the site's forms. Adds a token to
// form submissions sent to the site's API, whatever script the page uses.
(function () {
  var turnstileKey = (document.currentScript && document.currentScript.dataset.sitekey) || '';
  if (!turnstileKey) return;
  var forms = document.querySelectorAll('form#contactForm, form#guestForm, form[data-newsletter], form[data-comments]');
  if (!forms.length) return;
  var token = '';
  window.__tsDone = function (t) { token = t; };
  forms.forEach(function (f) {
    var box = document.createElement('div');
    box.className = 'cf-turnstile';
    box.setAttribute('data-sitekey', turnstileKey);
    box.setAttribute('data-callback', '__tsDone');
    box.setAttribute('data-theme', document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
    box.style.margin = '0.75rem 0';
    var btn = f.querySelector('button[type="submit"], .submit-btn');
    (btn && btn.parentNode === f ? f.insertBefore(box, btn) : f.appendChild(box));
  });
  var s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
  s.async = true; s.defer = true;
  document.head.appendChild(s);
  var orig = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    if (url && /\/api\/(contact|guest|subscribe|comments)\b/.test(url)) {
      init = init || {};
      var h = new Headers(init.headers || {});
      h.set('cf-turnstile-response', token);
      init.headers = h;
      setTimeout(function () { if (window.turnstile) { window.turnstile.reset(); token = ''; } }, 0);
    }
    return orig.call(this, input, init);
  };
})();
