// Database permission tests: runs supabase/schema.sql on an in-memory Postgres (PGlite)
// with stand-ins for Supabase's auth/storage schemas, then checks what each role can do.
// Run with: npm test
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
const ADMIN = '11111111-1111-1111-1111-111111111111', USER = '22222222-2222-2222-2222-222222222222';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };

// Minimal stand-in for what Supabase provides
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal', coalesce(nullif(current_setting('request.jwt.claim.aal', true), ''), 'aal1'), 'amr', coalesce(nullif(current_setting('request.jwt.claim.amr', true), ''), '[]')::jsonb) $$;
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid, provider text, identity_data jsonb);
  create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  insert into auth.users values ('${ADMIN}', 'admin@x.com'), ('${USER}', 'user@x.com');
`);
await db.exec(schema);
await db.exec(schema); // must be re-runnable
await db.exec(`
  insert into public.admins values ('${ADMIN}');
  insert into public.posts (slug, title, content, status, published_at) values ('hello', 'Hello', 'x', 'published', now()), ('secret-draft', 'Draft', 'y', 'draft', null);
  insert into public.messages (name, email, message) values ('A', 'a@x.com', 'hi');
  insert into public.guest_submissions (full_name, email, title, content) values ('G', 'g@x.com', 'Guest', 'body');
  update public.projects set published = false where sort_order = 3;
`);
ok('seed projects inserted once', (await db.query('select count(*)::int n from public.projects')).rows[0].n === 3);

async function as(role, uid, fn) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`);
  try { return await fn(); } finally { await db.exec(`reset role;`); }
}
const run = async (sql) => { try { const r = await db.query(sql); return { rows: r.rows, affected: r.affectedRows }; } catch (e) { return { error: e.message }; } };

// ── Visitors (anon)
await as('anon', null, async () => {
  const posts = await run('select slug from public.posts');
  ok('anon sees only published posts', posts.rows?.length === 1 && posts.rows[0].slug === 'hello', JSON.stringify(posts.rows));
  ok('anon sees only published projects', (await run('select * from public.projects')).rows?.length === 2);
  { const r = await run('select * from public.messages'); ok('anon cannot read messages', !!r.error || r.rows?.length === 0, r.error ? '(denied)' : ''); }
  { const r = await run('select * from public.guest_submissions'); ok('anon cannot read guest submissions', !!r.error || r.rows?.length === 0, r.error ? '(denied)' : ''); }
  ok('anon cannot insert messages', !!(await run(`insert into public.messages (name,email,message) values ('x','x@x.com','spam')`)).error);
  ok('anon cannot insert posts', !!(await run(`insert into public.posts (slug,title) values ('hack','Hack')`)).error);
  { const r = await run(`update public.posts set title='pwned'`); ok('anon cannot change posts', !!r.error || r.affected === 0, r.error ? '(denied)' : ''); }
  { const r = await run(`delete from public.posts`); ok('anon cannot delete posts', !!r.error || r.affected === 0, r.error ? '(denied)' : ''); }
  ok('anon cannot list admins', (await run('select * from public.admins')).rows?.length === 0 || !!(await run('select * from public.admins')).error);
});

// ── Signed-in but NOT an admin
await as('authenticated', USER, async () => {
  ok('non-admin sees only published posts', (await run('select * from public.posts')).rows?.length === 1);
  ok('non-admin cannot read messages', (await run('select * from public.messages')).rows?.length === 0);
  ok('non-admin cannot read guest submissions', (await run('select * from public.guest_submissions')).rows?.length === 0);
  ok('non-admin cannot insert posts', !!(await run(`insert into public.posts (slug,title) values ('x','X')`)).error);
  ok('non-admin cannot update posts', (await run(`update public.posts set title='pwned'`)).affected === 0);
  ok('non-admin cannot make self admin', !!(await run(`insert into public.admins values ('${USER}')`)).error);
  ok('non-admin is_admin() = false', (await run('select public.is_admin() a')).rows?.[0].a === false);
});

// ── Admin
await as('authenticated', ADMIN, async () => {
  ok('admin is_admin() = true', (await run('select public.is_admin() a')).rows?.[0].a === true);
  ok('admin sees own admin row', (await run('select * from public.admins')).rows?.length === 1);
  ok('admin sees drafts too', (await run('select * from public.posts')).rows?.length === 2);
  ok('admin reads messages', (await run('select * from public.messages')).rows?.length === 1);
  ok('admin reads guest submissions', (await run('select * from public.guest_submissions')).rows?.length === 1);
  ok('admin creates post', !(await run(`insert into public.posts (slug,title,content) values ('new-post','New','z')`)).error);
  const upd = await run(`update public.posts set title='Edited' where slug='new-post' returning updated_at, created_at`);
  ok('admin edits post (updated_at bumps)', upd.rows?.length === 1);
  ok('admin marks message read', (await run(`update public.messages set is_read = true`)).affected === 1);
  ok('admin approves guest post', (await run(`update public.guest_submissions set status='approved'`)).affected === 1);
  ok('admin edits projects', (await run(`update public.projects set sort_order = sort_order`)).affected === 3);
  ok('admin deletes post', (await run(`delete from public.posts where slug='new-post'`)).affected === 1);
  ok('bad slug rejected', !!(await run(`insert into public.posts (slug,title) values ('Bad Slug!','x')`)).error);
  ok('bad status rejected', !!(await run(`update public.guest_submissions set status='maybe'`)).error);
});
// ── settings / pages / storage
await db.exec(`insert into public.settings (key, value) values ('home', '{"name":"Lord B"}');
  insert into public.pages (slug, title, body_html) values ('about', 'About', '<p>x</p>');
  insert into public.pages (slug, title, body_html, published) values ('secret-page', 'Secret', '<p>s</p>', false);`);
await as('anon', null, async () => {
  ok('anon reads settings', (await run('select * from public.settings')).rows?.length === 1);
  ok('anon reads published pages only', (await run('select slug from public.pages')).rows?.map((r) => r.slug).join() === 'about');
  { const r = await run(`update public.settings set value='{}'`); ok('anon cannot change settings', !!r.error || r.affected === 0); }
  ok('anon cannot add pages', !!(await run(`insert into public.pages (slug,title) values ('hack','x')`)).error);
  ok('anon cannot upload media', !!(await run(`insert into storage.objects (bucket_id,name) values ('media','x.png')`)).error);
});
await as('authenticated', USER, async () => {
  ok('non-admin cannot change settings', (await run(`update public.settings set value='{}'`)).affected === 0);
  ok('non-admin cannot upload media', !!(await run(`insert into storage.objects (bucket_id,name) values ('media','x.png')`)).error);
  ok('non-admin cannot see hidden page', (await run(`select * from public.pages where slug='secret-page'`)).rows?.length === 0);
});
await as('authenticated', ADMIN, async () => {
  ok('admin upserts settings', !(await run(`insert into public.settings (key,value) values ('site','{"brandFirst":"X"}') on conflict (key) do update set value=excluded.value`)).error);
  ok('admin sees hidden page', (await run(`select * from public.pages where slug='secret-page'`)).rows?.length === 1);
  ok('admin creates page', !(await run(`insert into public.pages (slug,title) values ('new-page','New')`)).error);
  ok('admin uploads media', !(await run(`insert into storage.objects (bucket_id,name) values ('media','a.png')`)).error);
  ok('admin cannot write other buckets', !!(await run(`insert into storage.objects (bucket_id,name) values ('private','a.png')`)).error);
  ok('bad settings key rejected', !!(await run(`insert into public.settings (key,value) values ('evil','{}')`)).error);
  ok('bad page slug rejected', !!(await run(`insert into public.pages (slug,title) values ('Bad Slug','x')`)).error);
});
await as('anon', null, async () => {
  ok('anon can view media', (await run(`select * from storage.objects where bucket_id='media'`)).rows?.length === 1);
});
ok('media bucket is public', (await db.query(`select public from storage.buckets where id='media'`)).rows[0]?.public === true);
// ── additions
await db.exec(`insert into public.posts (slug, title, content, status, published_at) values ('future-post', 'Future', 'f', 'published', now() + interval '2 days');
  insert into public.subscribers (email) values ('a@b.co'); insert into public.redirects values ('/old', '/new', true, now());`);
await db.exec(`select public.track_view('/about', 'google.com')`); // as owner (stands in for service role)
await as('anon', null, async () => {
  ok('scheduled post hidden until its time', !(await run(`select slug from public.posts`)).rows?.some((r) => r.slug === 'future-post'));
  for (const t of ['revisions', 'drafts', 'page_views', 'subscribers']) { const r = await run(`select * from public.${t}`); ok(`anon cannot read ${t}`, !!r.error || r.rows?.length === 0); }
  ok('anon can read redirects', (await run(`select * from public.redirects`)).rows?.length === 1);
  ok('anon cannot call track_view directly', !!(await run(`select public.track_view('/x','')`)).error);
  ok('anon cannot add subscribers directly', !!(await run(`insert into public.subscribers (email) values ('x@y.z')`)).error);
});
await as('authenticated', ADMIN, async () => {
  ok('admin sees scheduled post', (await run(`select * from public.posts where slug='future-post'`)).rows?.length === 1);
  await run(`update public.settings set value='{"name":"v2"}' where key='home'`);
  const rev = await run(`select action, data->'value'->>'name' n from public.revisions where entity='settings' and entity_key='home' order by id`);
  ok('history records every save', rev.rows?.length >= 2 && rev.rows.at(-1).n === 'v2', JSON.stringify(rev.rows));
  ok('admin reads analytics', (await run(`select views from public.page_views`)).rows?.[0]?.views === 1);
  ok('admin manages subscribers', (await run(`select * from public.subscribers`)).rows?.length === 1);
  ok('admin writes drafts', !(await run(`insert into public.drafts values ('settings:home', '{}', now())`)).error);
  ok('admin adds redirect', !(await run(`insert into public.redirects (from_path, to_path) values ('/a', '/b')`)).error);
  ok('bad redirect path rejected', !!(await run(`insert into public.redirects (from_path, to_path) values ('no-slash', '/b')`)).error);
  ok('new settings keys allowed', !(await run(`insert into public.settings (key, value) values ('emails', '{}'), ('notfound', '{}')`)).error);
});
// two-factor: once the admin has a verified factor, an aal1 session can't change anything
await db.exec(`insert into auth.mfa_factors (user_id, status) values ('${ADMIN}', 'verified')`);
await as('authenticated', ADMIN, async () => {
  ok('2FA on + aal1: is_admin false', (await run('select public.is_admin() a')).rows?.[0].a === false);
  ok('2FA on + aal1: cannot edit', (await run(`update public.settings set value='{}' where key='home'`)).affected === 0);
});
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', false); select set_config('request.jwt.claim.aal', 'aal2', false);`);
ok('2FA on + aal2: is_admin true', (await db.query('select public.is_admin() a')).rows[0].a === true);
await db.exec(`reset role; select set_config('request.jwt.claim.aal', '', false);`);
// GitHub sign-in can stand in for the 2FA step, but only for the GitHub account named in admins.github_login
const isAdminWith = async (amr) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', false); select set_config('request.jwt.claim.amr', '${amr}', false);`);
  const r = (await db.query('select public.is_admin() a')).rows[0].a;
  await db.exec(`reset role; select set_config('request.jwt.claim.amr', '', false);`);
  return r;
};
const OAUTH = '[{"method":"oauth","timestamp":1}]', PASSWORD = '[{"method":"password","timestamp":1}]';
ok('GitHub session, no github_login set: still needs 2FA', (await isAdminWith(OAUTH)) === false);
await db.exec(`update public.admins set github_login = 'OneBismark' where user_id = '${ADMIN}';
  insert into auth.identities (user_id, provider, identity_data) values ('${ADMIN}', 'github', '{"user_name":"attacker"}');`);
ok('GitHub session from a different GitHub account: needs 2FA', (await isAdminWith(OAUTH)) === false);
await db.exec(`update auth.identities set identity_data = '{"user_name":"onebismark"}' where user_id = '${ADMIN}';`);
ok('GitHub session from your GitHub account: no 2FA step', (await isAdminWith(OAUTH)) === true);
ok('password session: still needs 2FA', (await isAdminWith(PASSWORD)) === false);
await db.exec(`insert into auth.identities (user_id, provider, identity_data) values ('${ADMIN}', 'github', '{"user_name":"attacker"}');`);
ok('a second GitHub account linked: 2FA needed again', (await isAdminWith(OAUTH)) === false);
await db.exec(`delete from auth.identities where identity_data->>'user_name' = 'attacker';`);
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER}', false); select set_config('request.jwt.claim.amr', '${OAUTH}', false);`);
ok('non-admin with GitHub: no access', (await db.query('select public.is_admin() a')).rows[0].a === false);
await db.exec(`reset role; select set_config('request.jwt.claim.amr', '', false); update public.admins set github_login = null;`);
await as('authenticated', ADMIN, async () => {
  ok('turning the GitHub shortcut on needs a 2FA session', !!(await run(`select public.set_github_login('onebismark')`)).error);
});
await as('authenticated', USER, async () => {
  ok('non-admin cannot set a GitHub login', !!(await run(`select public.set_github_login('attacker')`)).error);
});
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', false); select set_config('request.jwt.claim.aal', 'aal2', false);`);
ok('admin with 2FA can turn it on', !(await run(`select public.set_github_login('onebismark')`)).error);
await db.exec(`reset role; select set_config('request.jwt.claim.aal', '', false);`);
ok('saved', (await db.query(`select github_login from public.admins where user_id = '${ADMIN}'`)).rows[0].github_login === 'onebismark');
await db.exec(`update public.admins set github_login = null;`);
// ── photography & comments
await db.exec(`insert into public.albums (id, slug, title, published) values ('aaaaaaaa-0000-0000-0000-000000000001', 'portraits', 'Portraits', true), ('aaaaaaaa-0000-0000-0000-000000000002', 'hidden-album', 'Hidden', false);
  insert into public.photos (album_id, url) values ('aaaaaaaa-0000-0000-0000-000000000001', 'a.webp'), ('aaaaaaaa-0000-0000-0000-000000000002', 'b.webp');
  insert into public.comments (post_slug, name, email, body, status) values ('hello', 'Ama', 'ama@x.com', 'Nice', 'approved');`);
await as('anon', null, async () => {
  ok('anon sees published albums only', (await run('select slug from public.albums')).rows?.map((r) => r.slug).join() === 'portraits');
  ok('anon sees photos of published albums only', (await run('select url from public.photos')).rows?.map((r) => r.url).join() === 'a.webp');
  { const r = await run('select * from public.comments'); ok('anon cannot read comments (emails stay private)', !!r.error || r.rows?.length === 0); }
  ok('anon cannot add comments directly', !!(await run(`insert into public.comments (post_slug,name,body) values ('hello','x','spam')`)).error);
  ok('anon cannot add photos', !!(await run(`insert into public.photos (album_id,url) values ('aaaaaaaa-0000-0000-0000-000000000001','x')`)).error);
});
await db.exec(`delete from auth.mfa_factors`);
await as('authenticated', ADMIN, async () => {
  ok('admin sees hidden album', (await run('select * from public.albums')).rows?.length === 2);
  ok('admin moderates comments', (await run(`update public.comments set status='spam'`)).affected === 1);
  ok('admin adds photo', !(await run(`insert into public.photos (album_id,url) values ('aaaaaaaa-0000-0000-0000-000000000001','c.webp')`)).error);
  ok('deleting album removes its photos', !(await run(`delete from public.albums where slug='hidden-album'`)).error && (await run(`select * from public.photos where url='b.webp'`)).rows?.length === 0);
  ok('post SEO fields exist', !(await run(`update public.posts set seo_title='S', seo_description='D', og_image_url='https://x' where slug='hello'`)).error);
});
// ── account security tables
await db.exec(`insert into public.security_events (user_id, event, session_id) values ('${ADMIN}', 'sign_in', 's1'), ('${USER}', 'sign_in', 's2');
  insert into public.mfa_recovery_codes (user_id, code_hash) values ('${ADMIN}', 'h1');`);
ok('same session logged once', !!(await run(`insert into public.security_events (user_id, event, session_id) values ('${ADMIN}', 'sign_in', 's1')`)).error);
await as('anon', null, async () => {
  { const r = await run('select * from public.security_events'); ok('anon cannot read sign-in log', !!r.error || r.rows?.length === 0); }
  { const r = await run('select * from public.mfa_recovery_codes'); ok('anon cannot read backup codes', !!r.error || r.rows?.length === 0); }
});
await as('authenticated', USER, async () => {
  { const r = await run('select * from public.security_events'); ok('non-admin cannot read sign-in log', !!r.error || r.rows?.length === 0); }
});
await as('authenticated', ADMIN, async () => {
  const r = await run('select user_id from public.security_events');
  ok('admin reads only own sign-in log', r.rows?.length === 1 && r.rows[0].user_id === ADMIN, JSON.stringify(r));
  ok('admin cannot write sign-in log directly', !!(await run(`insert into public.security_events (user_id, event) values ('${ADMIN}', 'sign_in')`)).error);
  { const r2 = await run(`delete from public.security_events`); ok('admin cannot erase sign-in log', !!r2.error || r2.affected === 0); }
  { const r2 = await run('select * from public.mfa_recovery_codes'); ok('admin cannot read backup code hashes', !!r2.error || r2.rows?.length === 0); }
});
// ── birthday website: private settings row (holds the secret word) + wishes
await db.exec(`insert into public.settings (key, value) values ('birthday', '{"passcode":{"enabled":true,"word":"secret"}}'), ('site', '{}') on conflict (key) do nothing;
  insert into public.birthday_wishes (name, message, status) values ('Ama', 'Happy birthday', 'approved'), ('Kofi', 'HBD', 'pending');`);
ok('song uploads allowed in media bucket', (await db.query(`select 'audio/mpeg' = any(allowed_mime_types) a from storage.buckets where id='media'`)).rows[0]?.a === true);
await as('anon', null, async () => {
  ok('anon still reads public settings', (await run(`select key from public.settings where key='site'`)).rows?.length === 1);
  { const r = await run(`select * from public.settings where key='birthday'`); ok('anon cannot read birthday settings', !!r.error || r.rows?.length === 0); }
  { const r = await run('select * from public.birthday_wishes'); ok('anon cannot read wishes', !!r.error || r.rows?.length === 0); }
  ok('anon cannot add wishes directly', !!(await run(`insert into public.birthday_wishes (name, message) values ('x', 'spam')`)).error);
  { const r = await run(`update public.birthday_wishes set status='approved'`); ok('anon cannot approve wishes', !!r.error || r.affected === 0); }
});
await as('authenticated', USER, async () => {
  { const r = await run(`select * from public.settings where key='birthday'`); ok('non-admin cannot read birthday settings', !!r.error || r.rows?.length === 0); }
  { const r = await run('select * from public.birthday_wishes'); ok('non-admin cannot read wishes', !!r.error || r.rows?.length === 0); }
  { const r = await run(`update public.birthday_wishes set status='approved'`); ok('non-admin cannot approve wishes', !!r.error || r.affected === 0); }
});
await as('authenticated', ADMIN, async () => {
  ok('admin reads birthday settings', (await run(`select * from public.settings where key='birthday'`)).rows?.length === 1);
  ok('admin edits birthday settings', (await run(`update public.settings set value='{"passcode":{"enabled":false,"word":""}}' where key='birthday'`)).affected === 1);
  ok('admin reads all wishes', (await run('select * from public.birthday_wishes')).rows?.length === 2);
  ok('admin approves wishes', (await run(`update public.birthday_wishes set status='approved' where status='pending'`)).affected === 1);
  ok('wish status is checked', !!(await run(`update public.birthday_wishes set status='bogus'`)).error);
  ok('admin deletes wishes', (await run(`delete from public.birthday_wishes where name='Kofi'`)).affected === 1);
});
await as('service_role', null, async () => {
  ok('server reads birthday settings', (await run(`select * from public.settings where key='birthday'`)).rows?.length === 1);
  ok('server saves wishes', !(await run(`insert into public.birthday_wishes (name, message) values ('Esi', 'Enjoy!')`)).error);
  ok('wish length is checked', !!(await run(`insert into public.birthday_wishes (name, message) values ('Esi', repeat('x', 281))`)).error);
});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
