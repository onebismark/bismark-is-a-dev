// Apply the saved/system theme before first paint (no flash). Loaded in <head>, before anything is drawn.
(function () {
  var t = null;
  try { t = localStorage.getItem('theme'); } catch (e) {}
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  var m = document.getElementById('meta-theme-color');
  if (m) m.setAttribute('content', m.getAttribute('data-' + t) || (t === 'light' ? '#f5f3ee' : '#09090e'));
})();
