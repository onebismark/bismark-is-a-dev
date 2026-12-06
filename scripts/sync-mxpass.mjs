// Copies a MXPass "site" build (npm run build:site in onebismark/onebismark-mxpass) into this site:
//   index.html   → src/vendor/mxpass/index.html   (served by src/pages/tools/mxpass.ts with security headers)
//   cloud.html   → src/vendor/mxpass/cloud.html   (optional cloud connector, src/pages/tools/mxpass/cloud.ts)
//   mxpass-sw.js → public/tools/mxpass-sw.js       (offline cache, scoped to /tools/mxpass)
//   everything else → public/tools/mxpass/          (static, hashed assets)
// Usage: node scripts/sync-mxpass.mjs path/to/mxpass/dist-site [commit-sha]
import { cp, rm, mkdir, readdir, writeFile, access } from 'node:fs/promises';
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
  if (name === 'index.html' || name === 'cloud.html') await cp(join(src, name), join(vendor, name));
  else if (name === 'mxpass-sw.js') await cp(join(src, name), join(root, 'public/tools/mxpass-sw.js'));
  else await cp(join(src, name), join(pub, name), { recursive: true });
}
await writeFile(join(vendor, 'VERSION'), `${sha}\n`);
console.log(`MXPass synced from ${src} (${sha})`);
