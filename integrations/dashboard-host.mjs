// Serves the dashboard from its own subdomain (e.g. ctrl.lordbismark.me) on Vercel.
//
// Turned on by the DASHBOARD_HOST environment variable. Adds host-based rules at the very top
// of Vercel's routing table (they run before static files and functions):
//   • lordbismark.me/dashboard        → redirects to https://ctrl.lordbismark.me/
//   • ctrl.lordbismark.me/            → shows the dashboard
//   • ctrl.lordbismark.me/<a page>    → redirects to the same page on the main site
//   • everything on ctrl.* gets "noindex" so search engines never list it
import { readFile, writeFile } from 'node:fs/promises';
import { MOVED_PATHS } from '../src/lib/moved.mjs';
import { existsSync } from 'node:fs';
import { securityHeaders, astroScriptHashes, OWN_HEADERS } from '../src/lib/security-headers.mjs';

export default function dashboardHost() {
  return {
    name: 'dashboard-host',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        await addShortLinks(logger);
        await addMarkmixDashboard(logger);
        await addBirthdaySite(logger);
        await addMxDrive(logger);
        try { await dashboardRules(logger); } finally { await addSecurityHeaders(logger); }
      },
    },
  };
}

async function dashboardRules(logger) {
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
    // the Markmix Digital dashboard inside this one: ctrl.lordbismark.me/md, /md/leads …
    { src: '^/md(?:/[a-z_]*)?/?$', has: onDash, dest: `/${MD_PAGE}` },
    { src: `^/(${sections})/?$`, has: onDash, dest: `/${pageFile('overview').replace('overview', '$1')}` },
    // public pages asked for on the dashboard host go to the main site (files, APIs and previews stay)
    { src: '^/(?!api/|preview/|_astro/|_vercel/|_image|_server-islands/)([^.]*)$', has: onDash, status: 308, headers: { Location: `https://${site}/$1` } },
  ];
  config.routes = [...rules, ...(config.routes ?? [])];
  await writeFile(file, JSON.stringify(config, null, '\t'));
  logger.info(`Dashboard served at https://${dash}/ (redirect from https://${site}/dashboard)`);
}

// ── The Markmix Digital dashboard at /dashboard/md/<section> ────
// (Static files are written after this hook runs, so the page's path is fixed here: src/pages/dashboard/md.astro.)
const MD_PAGE = 'dashboard/md/index.html';
// One page (dashboard/md) answers every Markmix section address; the app inside picks the section.
async function addMarkmixDashboard(logger) {
  const file = new URL('../.vercel/output/config.json', import.meta.url);
  let config;
  try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
  config.routes = [{ src: '^/dashboard/md/[a-z_]+/?$', dest: `/${MD_PAGE}` }, ...(config.routes ?? [])];
  await writeFile(file, JSON.stringify(config, null, '\t'));
  logger.info('Markmix Digital dashboard at /dashboard/md (and /md on the dashboard host)');
}

// ── The birthday website at lordbismark.me/birthday ─────────────
// Its code lives in its own repo (onebismark/birthday) and deployment; this site shows it under its own
// address by passing /birthday/… through to that deployment. Its content is edited at ctrl.lordbismark.me/birthday.
// Not on the dashboard host, where /birthday is the dashboard section that controls it.
const BIRTHDAY_ORIGIN = (process.env.BIRTHDAY_ORIGIN || 'https://lb-birthday.vercel.app').replace(/\/$/, '');
const ROBOTS = { 'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex' };
async function addBirthdaySite(logger) {
  const file = new URL('../.vercel/output/config.json', import.meta.url);
  let config;
  try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
  const dash = (process.env.DASHBOARD_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const notDash = dash ? { missing: [{ type: 'host', value: dash }] } : {};
  const rules = [
    // no trailing slash, like every other page here (the page loads its files from /birthday/…)
    { src: '^/birthday/$', ...notDash, status: 308, headers: { Location: '/birthday' } },
    { src: '^/birthday$', ...notDash, dest: `${BIRTHDAY_ORIGIN}/`, headers: ROBOTS },
    { src: '^/birthday/(.+)$', ...notDash, dest: `${BIRTHDAY_ORIGIN}/$1`, headers: ROBOTS },
  ];
  config.routes = [...rules, ...(config.routes ?? [])];
  await writeFile(file, JSON.stringify(config, null, '\t'));
  logger.info(`Birthday website at /birthday (from ${BIRTHDAY_ORIGIN})`);
}

// ── MX Drive at lordbismark.me/mxdrive ──────────────────────────
// A private, end-to-end encrypted drive. Its code lives in its own repo (onebismark/mxdrive) and deployment,
// with its own Supabase project; this site only passes /mxdrive/… through to that deployment.
const MXDRIVE_ORIGIN = (process.env.MXDRIVE_ORIGIN || 'https://mxdrive.vercel.app').replace(/\/$/, '');
async function addMxDrive(logger) {
  const file = new URL('../.vercel/output/config.json', import.meta.url);
  let config;
  try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
  const dash = (process.env.DASHBOARD_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const notDash = dash ? { missing: [{ type: 'host', value: dash }] } : {};
  const rules = [
    { src: '^/mxdrive/$', ...notDash, status: 308, headers: { Location: '/mxdrive' } },
    { src: '^/mxdrive$', ...notDash, dest: `${MXDRIVE_ORIGIN}/`, headers: ROBOTS },
    { src: '^/mxdrive/(.+)$', ...notDash, dest: `${MXDRIVE_ORIGIN}/$1`, headers: ROBOTS },
  ];
  config.routes = [...rules, ...(config.routes ?? [])];
  await writeFile(file, JSON.stringify(config, null, '\t'));
  logger.info(`MX Drive at /mxdrive (from ${MXDRIVE_ORIGIN})`);
}

// ── Short links ─────────────────────────────────────────────────
// Answered by Vercel's edge before any page loads (no HTML, no JavaScript):
// the browser goes straight to the destination. 307 = temporary, so browsers
// don't remember it forever if a link changes later.
export const SHORT_LINKS = {
  '/chat': 'https://blacksky.community/profile/did:plc:n2romueix7j5qqlc6n4263qv',
  '/md': 'https://markmix-digital.vercel.app',
  // private habit tracker (its own private repo and Vercel project)
  '/self-mastery': 'https://reset.lordbismark.me',
};

// ── Moved to the Markmix Digital website ────────────────────────
// The company's pages and the free tools, MXPass included, live on the Markmix site now.
// (lordbismark.me/tools/mxpass itself is a small "moved" page: it lets people download vaults saved
// in this browser, then sends them on. See src/pages/tools/mxpass.astro.)
// 308 = permanent, so old links and search rankings carry over.
const MARKMIX = (process.env.PUBLIC_MARKMIX_URL || 'https://markmix-digital.vercel.app').replace(/\/$/, '');
// (The list itself is in src/lib/moved.mjs, shared with the site's menus.) /tools/mxpass isn't redirected
// here: it's a small page that helps people take vaults saved in their browser along first.
export const MOVED = Object.fromEntries(Object.entries(MOVED_PATHS).filter(([from]) => from !== '/tools/mxpass'));
// The MXPass cloud connector's old address goes to MXPass itself.
MOVED['/tools/mxpass/cloud'] = '/tools/mxpass';

async function addShortLinks(logger) {
  const file = new URL('../.vercel/output/config.json', import.meta.url);
  let config;
  try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
  const esc = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rules = [
    ...Object.entries(SHORT_LINKS).map(([from, to]) => ({
      src: `^${esc(from)}/?$`, status: 307, headers: { Location: to, 'Cache-Control': 'public, max-age=0, must-revalidate' },
    })),
    ...Object.entries(MOVED).map(([from, to]) => ({
      src: `^${esc(from)}/?$`, status: 308, headers: { Location: MARKMIX + to },
    })),
  ];
  config.routes = [...rules, ...(config.routes ?? [])];
  await writeFile(file, JSON.stringify(config, null, '\t'));
  logger.info(`Short links: ${Object.keys(SHORT_LINKS).join(', ')}; moved to ${MARKMIX}: ${Object.keys(MOVED).join(', ')}`);
}

// ── Security headers ─────────────────────────────────────────────
// First rule in the routing table, so every page, file and API answer gets them (continue: true lets
// the request carry on to its normal route). See src/lib/security-headers.mjs.
async function addSecurityHeaders(logger) {
  const file = new URL('../.vercel/output/config.json', import.meta.url);
  let config;
  try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
  const markmix = (process.env.PUBLIC_MARKMIX_URL || 'https://markmix-digital.vercel.app').replace(/\/$/, '');
  const rule = { src: `^/(?!(?:${OWN_HEADERS.join('|')})(?:/|$)).*$`, headers: securityHeaders({ markmix, scriptHashes: await astroScriptHashes() }), continue: true };
  config.routes = [rule, ...(config.routes ?? [])];
  await writeFile(file, JSON.stringify(config, null, '\t'));
  logger.info('Security headers added to every page.');
}
