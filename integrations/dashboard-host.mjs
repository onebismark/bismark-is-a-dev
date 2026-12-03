// Serves the dashboard from its own subdomain (e.g. ctrl.lordbismark.me) on Vercel.
//
// Turned on by the DASHBOARD_HOST environment variable. Adds host-based rules at the very top
// of Vercel's routing table (they run before static files and functions):
//   • lordbismark.me/dashboard        → redirects to https://ctrl.lordbismark.me/
//   • ctrl.lordbismark.me/            → shows the dashboard
//   • ctrl.lordbismark.me/<a page>    → redirects to the same page on the main site
//   • everything on ctrl.* gets "noindex" so search engines never list it
import { readFile, writeFile } from 'node:fs/promises';

export default function dashboardHost() {
  return {
    name: 'dashboard-host',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        const dash = (process.env.DASHBOARD_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        if (!dash) return;
        const site = (process.env.SITE_HOST || 'lordbismark.me').trim().toLowerCase();
        const file = new URL('../.vercel/output/config.json', import.meta.url);
        let config;
        try { config = JSON.parse(await readFile(file, 'utf8')); } catch { logger.warn('No Vercel output found; skipping dashboard host rules.'); return; }
        const onDash = [{ type: 'host', value: dash }];
        const rules = [
          ...[site, `www.${site}`].map((h) => ({
            src: '^/dashboard/?$', has: [{ type: 'host', value: h }], status: 308, headers: { Location: `https://${dash}/` },
          })),
          { src: '^/(.*)$', has: onDash, headers: { 'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin' }, continue: true },
          { src: '^/dashboard/?$', has: onDash, status: 308, headers: { Location: '/' } },
          { src: '^/$', has: onDash, dest: '/dashboard/index.html' },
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
