// Restore drill: proves a backup can actually be restored, every week, without touching the real database.
// It builds a throwaway Postgres in memory (PGlite), creates the tables from supabase/schema.sql (and the
// Markmix tables from markmix.sql when available), loads every row from the backup and compares the counts.
//
//   node scripts/restore-check.mjs backup/lordbismark-YYYY-MM-DD.json [path/to/markmix.sql]
//
// Exit code 1 (and a list of problems) if anything didn't restore.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, existsSync } from 'node:fs';

const file = process.argv[2];
const markmixSql = process.argv[3];
if (!file || !existsSync(file)) { console.error('Usage: node scripts/restore-check.mjs <backup.json> [markmix.sql]'); process.exit(2); }
const backup = JSON.parse(readFileSync(file, 'utf8'));

const db = new PGlite();
// Minimal stand-ins for what Supabase provides (auth users, storage).
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid, provider text, identity_data jsonb);
  create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
`);
const strip = (sql) => sql.replace(/^notify pgrst.*$/gim, '');
await db.exec(strip(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8')));
const haveMarkmix = Boolean(markmixSql && existsSync(markmixSql));
if (haveMarkmix) await db.exec(strip(readFileSync(markmixSql, 'utf8')));

// Restore as the database owner: skip triggers and foreign-key checks, like a real restore (pg_restore).
await db.exec(`set session_replication_role = replica;`);
// Starter rows created by the setup scripts would clash with the backup's own rows.
const tables = Object.keys(backup).filter((k) => Array.isArray(backup[k]) && k !== 'media');
for (const t of tables) await db.exec(`delete from public.${t}`).catch(() => {});

const problems = [];
const report = [];
for (const t of tables) {
  const rows = backup[t];
  const exists = (await db.query(`select to_regclass('public.${t}') is not null as ok`)).rows[0].ok;
  if (!exists) {
    if (t.startsWith('mm_') && !haveMarkmix) { report.push(`${t}: ${rows.length} rows (not checked: markmix.sql not available)`); continue; }
    problems.push(`${t}: table missing in the schema`); continue;
  }
  if (!rows.length) { report.push(`${t}: 0 rows`); continue; }
  try {
    await db.query(`insert into public.${t} overriding system value select * from json_populate_recordset(null::public.${t}, $1::json)`, [JSON.stringify(rows)]);
    const n = (await db.query(`select count(*)::int n from public.${t}`)).rows[0].n;
    if (n !== rows.length) problems.push(`${t}: backup has ${rows.length} rows, restored ${n}`);
    report.push(`${t}: ${n}/${rows.length} rows restored`);
  } catch (e) {
    problems.push(`${t}: ${e.message}`);
  }
}
for (const t of Object.keys(backup)) if (backup[t]?.error) problems.push(`${t}: wasn't exported (${String(backup[t].error).slice(0, 120)})`);

console.log(`Restore check of ${file} (exported ${backup.exported_at}):`);
report.forEach((r) => console.log('  ' + r));
if (problems.length) { console.log('\nProblems:'); problems.forEach((p) => console.log('  ✗ ' + p)); process.exit(1); }
console.log('\n✓ The backup restores completely.');
