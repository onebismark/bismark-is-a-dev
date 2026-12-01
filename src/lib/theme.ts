const DARK_BG = '#09090e';
const LIGHT_BG = '#f5f3ee';

export function applyTheme(theme: 'light' | 'dark', persist = true) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.getElementById('meta-theme-color');
  meta?.setAttribute('content', meta.getAttribute(`data-${theme}`) || (theme === 'light' ? LIGHT_BG : DARK_BG));
  if (persist) {
    try { localStorage.setItem('theme', theme); } catch { /* private mode */ }
  }
}

export function initTheme() {
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  });

  // Follow the OS setting while the visitor hasn't picked a theme themselves.
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('theme'); } catch { /* ignore */ }
    if (!saved) applyTheme(e.matches ? 'light' : 'dark', false);
  });

  // Mobile menu
  const nav = document.querySelector<HTMLElement>('.site-nav');
  const menuBtn = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  if (nav && menuBtn) {
    menuBtn.addEventListener('click', () => {
      const open = nav.dataset.open !== 'true';
      nav.dataset.open = String(open);
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.dataset.open === 'true') {
        nav.dataset.open = 'false';
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.focus();
      }
    });
  }
}
