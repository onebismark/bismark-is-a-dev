// Copies a MXPass "site" build (npm run build:site in onebismark/onebismark-mxpass) into this site:
//   index.html   → read for its script/stylesheet URLs → src/vendor/mxpass/assets.json
//                  (src/pages/tools/mxpass.astro renders the page with the site layout)
//   mxpass-sw.js → public/tools/mxpass-sw.js       (offline cache, scoped to /tools/mxpass)
//   everything else → public/tools/mxpass/          (static, hashed assets + site-boot.js)
// Usage: node scripts/sync-mxpass.mjs path/to/mxpass/dist-site [commit-sha]
import { cp, rm, mkdir, readdir, writeFile, readFile, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const src = resolve(process.argv[2] || '');
const sha = process.argv[3] || 'local';
await access(join(src, 'index.html')).catch(() => { console.error(`No MXPass site build at ${src}`); process.exit(1); });

const root = resolve(import.meta.dirname, '..');
const pub = join(root, 'public/tools/mxpass');
const vendor = join(root, 'src/vendor/mxpass');
await rm(pub, { recursive: true, force: true });
await rm(vendor, { recursive: true, force: true });
await mkdir(pub, { recursive: true });
await mkdir(vendor, { recursive: true });

for (const name of await readdir(src)) {
  if (name === 'index.html') continue;
  else if (name === 'mxpass-sw.js') await cp(join(src, name), join(root, 'public/tools/mxpass-sw.js'));
  else await cp(join(src, name), join(pub, name), { recursive: true });
}
const html = await readFile(join(src, 'index.html'), 'utf8');
const js = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
const css = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
if (!js.length || !js.every((u) => u.startsWith('/tools/mxpass/'))) { console.error('Unexpected MXPass build (scripts must live under /tools/mxpass/).'); process.exit(1); }
await writeFile(join(vendor, 'assets.json'), JSON.stringify({ js, css }, null, 2) + '\n');
await writeFile(join(vendor, 'VERSION'), `${sha}\n`);
console.log(`MXPass synced from ${src} (${sha})`);
