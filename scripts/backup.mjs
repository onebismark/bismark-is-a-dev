// Exports all site content from Supabase to backup/<date>.json (used by the weekly GitHub Action).
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.
import { mkdirSync, writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }

// lordbismark.me's tables, then Markmix Digital's (same database, mm_ prefix).
const tables = ['settings', 'pages', 'posts', 'projects', 'redirects', 'guest_submissions', 'messages', 'subscribers', 'admins', 'birthday_wishes',
  'mm_settings', 'mm_projects', 'mm_pages', 'mm_leads', 'mm_staff', 'mm_audit', 'mm_payments'];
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

// list media files too (names + public URLs; the files stay in Supabase Storage)
const media = await fetch(`${url}/storage/v1/object/list/media`, {
  method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ prefix: '', limit: 1000 }),
}).then((r) => (r.ok ? r.json() : [])).catch(() => []);
out.media = media.map((f) => ({ name: f.name, url: `${url}/storage/v1/object/public/media/${f.name}` }));

mkdirSync('backup', { recursive: true });
const file = `backup/lordbismark-${new Date().toISOString().slice(0, 10)}.json`;
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`Wrote ${file}`);
