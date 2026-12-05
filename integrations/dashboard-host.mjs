// Serves the dashboard from its own subdomain (e.g. ctrl.lordbismark.me) on Vercel.
//
// Turned on by the DASHBOARD_HOST environment variable. Adds host-based rules at the very top
// of Vercel's routing table (they run before static files and functions):
//   • lordbismark.me/dashboard        → redirects to https://ctrl.lordbismark.me/
//   • ctrl.lordbismark.me/            → shows the dashboard
//   • ctrl.lordbismark.me/<a page>    → redirects to the same page on the main site
//   • everything on ctrl.* gets "noindex" so search engines never list it
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

export default function dashboardHost() {
  return {
    name: 'dashboard-host',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        await addShortLinks(logger);
        const dash = (process.env.DASHBOARD_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        if (!dash) return;
        const site = (process.env.SITE_HOST || 'lordbismark.me').trim().toLowerCase();
        const file = new URL('../.vercel/output/config.json', import.meta.url);
        let config;
        try { config = JSON.parse(await readFile(file, 'utf8')); } catch { logger.warn('No Vercel output found; skipping dashboard host rules.'); return; }
        const onDash = [{ type: 'host', value: dash }];
        // the dashboard's own sections (ctrl.lordbismark.me/posts …)
        const list = await readFile(new URL('../src/components/admin/sections.ts', import.meta.url), 'utf8');
        const sections = [...list.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).join('|');
        const out = new URL('../.vercel/output/static/', import.meta.url);
        const page = (rel) => existsSync(new URL(rel, out));
        const pageFile = (s) => (s ? [`dashboard/${s}/index.html`, `dashboard/${s}.html`] : ['dashboard/index.html', 'dashboard.html']).find(page) ?? 'dashboard/index.html';
        const rules = [
          // old addresses on the main site → same section on the subdomain
          ...[site, `www.${site}`].map((h) => ({
            src: '^/dashboard(?:/(.*?))?/?$', has: [{ type: 'host', value: h }], status: 308, headers: { Location: `https://${dash}/$1` },
          })),
          { src: '^/(.*)$', has: onDash, headers: { 'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin' }, continue: true },
          { src: '^/dashboard(?:/(.*?))?/?$', has: onDash, status: 308, headers: { Location: '/$1' } },
          { src: '^/$', has: onDash, dest: `/${pageFile('')}` },
          { src: `^/(${sections})/?$`, has: onDash, dest: `/${pageFile('overview').replace('overview', '$1')}` },
          // public pages asked for on the dashboard host go to the main site (files, APIs and previews stay)
          { src: '^/(?!api/|preview/|_astro/|_vercel/|_image|_server-islands/)([^.]*)$', has: onDash, status: 308, headers: { Location: `https://${site}/$1` } },
        ];
        config.routes = [...rules, ...(config.routes ?? [])];
        await writeFile(file, JSON.stringify(config, null, '\t'));
        logger.info(`Dashboard served at https://${dash}/ (redirect from https://${site}/dashboard)`);
      },
    },
  };
}

// ── Short links ─────────────────────────────────────────────────
// Answered by Vercel's edge before any page loads (no HTML, no JavaScript):
// the browser goes straight to the destination. 307 = temporary, so browsers
// don't remember it forever if a link changes later.
export const SHORT_LINKS = {
  '/chat': 'https://blacksky.community/profile/did:plc:n2romueix7j5qqlc6n4263qv',
};

async function addShortLinks(logger) {
  const file = new URL('../.vercel/output/config.json', import.meta.url);
  let config;
  try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
  const esc = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rules = Object.entries(SHORT_LINKS).map(([from, to]) => ({
    src: `^${esc(from)}/?$`, status: 307, headers: { Location: to, 'Cache-Control': 'public, max-age=0, must-revalidate' },
  }));
  config.routes = [...rules, ...(config.routes ?? [])];
  await writeFile(file, JSON.stringify(config, null, '\t'));
  logger.info(`Short links: ${Object.keys(SHORT_LINKS).join(', ')}`);
}
