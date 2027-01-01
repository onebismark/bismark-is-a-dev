// Exports all site content from Supabase to backup/<date>.json (used by the weekly GitHub Action).
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.
import { mkdirSync, writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }

// lordbismark.me's tables, then Markmix Digital's (same database, mm_ prefix).
const tables = ['settings', 'pages', 'posts', 'projects', 'redirects', 'guest_submissions', 'messages', 'subscribers', 'admins', 'birthday_wishes', 'comments', 'albums', 'photos', 'drafts',
  'mm_settings', 'mm_projects', 'mm_pages', 'mm_leads', 'mm_staff', 'mm_audit', 'mm_payments', 'mm_donations', 'mm_drafts'];
const out = { exported_at: new Date().toISOString() };

for (const t of tables) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/${t}?select=*`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Range: `${from}-${from + 999}`, 'Range-Unit': 'items' },
    });
    if (!res.ok) { out[t] = { error: `${res.status} ${await res.text()}` }; break; }
    const data = await res.json();
    rows.push(...data);
    if (data.length < 1000) { out[t] = rows; break; }
  }
  console.log(`${t}: ${Array.isArray(out[t]) ? out[t].length : 'error'}`);
}

// Media files: the list goes in the JSON, and every picture is downloaded too, so nothing is lost
// if the Supabase project ever is. (Folders are followed; files already saved in the backup repo
// are skipped by git when unchanged.)
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
async function listMedia(prefix = '') {
  const items = await fetch(`${url}/storage/v1/object/list/media`, { method: 'POST', headers, body: JSON.stringify({ prefix, limit: 1000 }) })
    .then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const files = [];
  for (const it of items) {
    const name = prefix ? `${prefix}/${it.name}` : it.name;
    if (it.id) files.push({ name, size: it.metadata?.size ?? null });
    else files.push(...(await listMedia(name))); // a folder
  }
  return files;
}
const mediaFiles = await listMedia();
out.media = mediaFiles.map((f) => ({ name: f.name, size: f.size, url: `${url}/storage/v1/object/public/media/${f.name}` }));
let saved = 0;
for (const f of mediaFiles) {
  if (f.name.includes('..')) continue;
  const res = await fetch(`${url}/storage/v1/object/media/${f.name.split('/').map(encodeURIComponent).join('/')}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } }).catch(() => null);
  if (!res?.ok) { console.log(`media: couldn't download ${f.name}`); continue; }
  const path = `backup/media/${f.name}`;
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  saved++;
}
console.log(`media: ${saved} of ${mediaFiles.length} files downloaded`);

mkdirSync('backup', { recursive: true });
const file = `backup/lordbismark-${new Date().toISOString().slice(0, 10)}.json`;
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`Wrote ${file}`);
