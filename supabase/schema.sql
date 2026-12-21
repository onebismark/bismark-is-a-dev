-- ═══════════════════════════════════════════════════════════════
-- lordbismark.me — Supabase schema
-- Run this once in Supabase → SQL Editor → New query → Run.
-- Safe to re-run: it only creates what's missing.
-- ═══════════════════════════════════════════════════════════════

-- ── Admins ──────────────────────────────────────────────────────
-- Anyone listed here can use the dashboard at /dashboard.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Optional: the GitHub username allowed to sign in to the dashboard without the 2FA step.
-- Set it with:  update public.admins set github_login = 'your-github-username';
alter table public.admins add column if not exists github_login text;

-- An admin is someone in public.admins. If they've turned on two-factor login,
-- their session must have passed it (aal2) before they can change anything,
-- unless they signed in with GitHub as the exact GitHub account named in admins.github_login
-- (GitHub then provides the second factor; someone who links a different GitHub account gets nothing).
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
     and (
       coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
       or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
       or (
         -- this session was started by signing in with GitHub…
         exists (
           select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end) m
           where m ->> 'method' = 'oauth'
         )
         -- …and the connected GitHub account is the one you named
         and exists (
           select 1 from public.admins a
           join auth.identities i on i.user_id = a.user_id and i.provider = 'github'
           where a.user_id = auth.uid()
             and coalesce(a.github_login, '') <> ''
             and lower(coalesce(i.identity_data ->> 'user_name', i.identity_data ->> 'preferred_username', '')) = lower(a.github_login)
         )
         -- …and no other GitHub account is connected (the session token doesn't say which one was used)
         and not exists (
           select 1 from public.admins a
           join auth.identities i on i.user_id = a.user_id and i.provider = 'github'
           where a.user_id = auth.uid()
             and lower(coalesce(i.identity_data ->> 'user_name', i.identity_data ->> 'preferred_username', '')) <> lower(coalesce(a.github_login, ''))
         )
       )
     );
$$;

-- Turn "GitHub sign-in skips the 2FA step" on or off from the dashboard.
-- Only an admin, and (if 2FA is on) only from a session that passed 2FA, can change it.
create or replace function public.set_github_login(login text)
returns void
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Only admins can change this';
  end if;
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2'
     and exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') then
    raise exception 'Sign in with your email, password and two-factor code to change this';
  end if;
  update public.admins set github_login = nullif(trim(coalesce(login, '')), '') where user_id = auth.uid();
end;
$$;
revoke all on function public.set_github_login(text) from public, anon;
grant execute on function public.set_github_login(text) to authenticated;

-- keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

-- ── Blog posts ──────────────────────────────────────────────────
create table if not exists public.posts (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null check (char_length(title) between 1 and 200),
  excerpt      text check (char_length(excerpt) <= 400),
  content      text not null default '',          -- Markdown
  category     text,
  cover_url    text,
  author_name  text not null default 'Bismark Agyapong',
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists posts_published_idx on public.posts (status, published_at desc);
drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts for each row execute function public.touch_updated_at();

-- ── Projects ────────────────────────────────────────────────────
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  category    text not null default 'Web',
  description text not null default '',
  tech        text[] not null default '{}',
  url         text,
  link_label  text,
  sort_order  int not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();

-- ── Guest post submissions (from /guest) ────────────────────────
create table if not exists public.guest_submissions (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  email       text not null,
  website     text,
  bio         text,
  title       text not null,
  category    text,
  excerpt     text,
  content     text not null,
  topics      text[] not null default '{}',
  image_urls  text[] not null default '{}',
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_notes text,
  post_id     uuid references public.posts (id) on delete set null,
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists guest_status_idx on public.guest_submissions (status, created_at desc);

-- ── Contact messages (from /contact and /contact-company) ───────
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  source     text not null default 'contact',
  name       text not null,
  email      text not null,
  company    text,
  subject    text,
  message    text not null,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_created_idx on public.messages (created_at desc);

-- ── Site settings (navigation, footer, homepage, theme, …) ───────
-- One row per section; the value is merged over the site's built-in defaults.
create table if not exists public.settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- ── Pages (About, Now, Services, … and any new page) ────────────
-- A row here overrides the built-in version of that page; published=false hides it.
create table if not exists public.pages (
  slug        text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$'),
  title       text not null,
  description text not null default '',
  noindex     boolean not null default false,
  og_type     text not null default 'website' check (og_type in ('website', 'article', 'profile')),
  body_html   text not null default '',
  page_css    text not null default '',
  page_js     text not null default '',
  published   boolean not null default true,
  sort_order  int not null default 100,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
drop trigger if exists pages_touch on public.pages;
create trigger pages_touch before update on public.pages for each row execute function public.touch_updated_at();

-- ═══ Additions (history, previews, analytics, newsletter, redirects) ═══

alter table public.posts add column if not exists newsletter_sent_at timestamptz;
alter table public.messages add column if not exists replied_at timestamptz;
alter table public.guest_submissions add column if not exists replied_at timestamptz;

-- Project pages (/projects/<slug>): the story behind each project.
alter table public.projects add column if not exists slug text;
alter table public.projects add column if not exists year text;
alter table public.projects add column if not exists role text;
alter table public.projects add column if not exists cover text;
alter table public.projects add column if not exists repo_url text;
alter table public.projects add column if not exists problem text;
alter table public.projects add column if not exists build text;
alter table public.projects add column if not exists learned text;
alter table public.projects add column if not exists screenshots text[] not null default '{}';
create unique index if not exists projects_slug_key on public.projects (slug) where slug is not null;

alter table public.settings drop constraint if exists settings_key_check;
alter table public.settings add constraint settings_key_check
  check (key in ('site', 'theme', 'home', 'tools', 'blog', 'projects_page', 'emails', 'notfound', 'photography', 'birthday', 'cv', 'til', 'links', 'share'));

-- Edit history: every save of a setting, page or post is kept (last 50 each).
create table if not exists public.revisions (
  id         bigint generated always as identity primary key,
  entity     text not null,            -- 'settings' | 'pages' | 'posts'
  entity_key text not null,            -- settings key, page slug or post id
  action     text not null,            -- INSERT | UPDATE | DELETE
  data       jsonb not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index if not exists revisions_lookup on public.revisions (entity, entity_key, id desc);

create or replace function public.record_revision()
returns trigger language plpgsql security definer set search_path = public as $$
declare d jsonb; k text;
begin
  d := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  k := case tg_table_name when 'settings' then d ->> 'key' when 'pages' then d ->> 'slug' else d ->> 'id' end;
  insert into public.revisions (entity, entity_key, action, data) values (tg_table_name, k, tg_op, d);
  delete from public.revisions where id in (
    select id from public.revisions where entity = tg_table_name and entity_key = k order by id desc offset 50
  );
  return null;
end; $$;

drop trigger if exists settings_history on public.settings;
create trigger settings_history after insert or update or delete on public.settings for each row execute function public.record_revision();
drop trigger if exists pages_history on public.pages;
create trigger pages_history after insert or update or delete on public.pages for each row execute function public.record_revision();
drop trigger if exists posts_history on public.posts;
create trigger posts_history after insert or update or delete on public.posts for each row execute function public.record_revision();

-- Unpublished previews from the dashboard ("settings:home", "page:about", …)
create table if not exists public.drafts (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Privacy-friendly analytics: page views per day, no cookies, no IP addresses.
create table if not exists public.page_views (
  day      date not null default current_date,
  path     text not null,
  referrer text not null default '',
  views    int not null default 0,
  primary key (day, path, referrer)
);
create or replace function public.track_view(p_path text, p_referrer text)
returns void language sql security definer set search_path = public as $$
  insert into public.page_views (day, path, referrer, views)
  values (current_date, left(p_path, 200), left(coalesce(p_referrer, ''), 120), 1)
  on conflict (day, path, referrer) do update set views = public.page_views.views + 1;
$$;
revoke all on function public.track_view(text, text) from public, anon, authenticated;
grant execute on function public.track_view(text, text) to service_role;

-- Newsletter subscribers (double opt-in)
create table if not exists public.subscribers (
  id           uuid primary key default gen_random_uuid(),
  email        text not null,
  status       text not null default 'pending' check (status in ('pending', 'confirmed', 'unsubscribed')),
  token        uuid not null default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  confirmed_at timestamptz
);
create unique index if not exists subscribers_email_key on public.subscribers (lower(email));

-- Redirects (old URL → new URL)
create table if not exists public.redirects (
  from_path  text primary key check (from_path ~ '^/[^?#]*$'),
  to_path    text not null,
  permanent  boolean not null default true,
  created_at timestamptz not null default now()
);

-- ═══ Photography, comments, post SEO ═══════════════════════════

alter table public.posts add column if not exists seo_title text;
alter table public.posts add column if not exists seo_description text;
alter table public.posts add column if not exists og_image_url text;

-- Photo albums for /photography
create table if not exists public.albums (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title       text not null,
  description text not null default '',
  cover_url   text,
  sort_order  int not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
drop trigger if exists albums_touch on public.albums;
create trigger albums_touch before update on public.albums for each row execute function public.touch_updated_at();

create table if not exists public.photos (
  id         uuid primary key default gen_random_uuid(),
  album_id   uuid not null references public.albums (id) on delete cascade,
  url        text not null,             -- full size (max 2000px)
  thumb_url  text,                      -- grid size (max 720px)
  width      int,
  height     int,
  caption    text not null default '',
  alt        text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists photos_album_idx on public.photos (album_id, sort_order);

-- Blog comments (moderated). Visitors never read this table directly: the site's
-- server shows approved comments without email addresses.
create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_slug  text not null,
  name       text not null check (char_length(name) between 1 and 80),
  email      text,
  body       text not null check (char_length(body) between 1 and 4000),
  status     text not null default 'pending' check (status in ('pending', 'approved', 'spam')),
  is_author  boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_slug, status, created_at);

-- ═══ Table access for the Data API ══════════════════════════════
-- Newer Supabase projects don't automatically expose new tables to the
-- API roles. Grant access explicitly; the RLS policies below still decide
-- which rows each role can actually see or change.
grant usage on schema public to anon, authenticated;
grant select on public.posts, public.projects, public.settings, public.pages to anon;
grant select, insert, update, delete on public.posts, public.projects,
  public.guest_submissions, public.messages, public.settings, public.pages to authenticated;
grant select on public.admins to authenticated;
grant select on public.redirects to anon;
grant select on public.albums, public.photos to anon;
grant select, insert, update, delete on public.albums, public.photos, public.comments to authenticated;
grant all on public.albums, public.photos, public.comments to service_role;
grant select, insert, update, delete on public.revisions, public.drafts, public.page_views,
  public.subscribers, public.redirects to authenticated;
grant all on public.revisions, public.drafts, public.page_views, public.subscribers, public.redirects to service_role;
grant execute on function public.is_admin() to anon, authenticated;
grant all on public.posts, public.projects, public.guest_submissions,
  public.messages, public.admins, public.settings, public.pages to service_role;

-- ═══ Row Level Security ═════════════════════════════════════════
alter table public.admins            enable row level security;
alter table public.posts             enable row level security;
alter table public.projects          enable row level security;
alter table public.guest_submissions enable row level security;
alter table public.messages          enable row level security;
alter table public.settings          enable row level security;
alter table public.pages             enable row level security;
alter table public.revisions         enable row level security;
alter table public.drafts            enable row level security;
alter table public.page_views        enable row level security;
alter table public.subscribers       enable row level security;
alter table public.redirects         enable row level security;
alter table public.albums            enable row level security;
alter table public.photos            enable row level security;
alter table public.comments          enable row level security;

-- admins: a signed-in user can only see whether they themselves are an admin
drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins for select to authenticated using (user_id = auth.uid());

-- posts: everyone reads published; admins do everything
drop policy if exists "posts public read" on public.posts;
create policy "posts public read" on public.posts for select to anon, authenticated
  using (status = 'published' and (published_at is null or published_at <= now()));
drop policy if exists "posts admin all" on public.posts;
create policy "posts admin all" on public.posts for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- projects: everyone reads published; admins do everything
drop policy if exists "projects public read" on public.projects;
create policy "projects public read" on public.projects for select to anon, authenticated using (published);
drop policy if exists "projects admin all" on public.projects;
create policy "projects admin all" on public.projects for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- guest submissions & messages: admins only.
-- (The public forms insert through the site's server API with the service-role key,
--  so visitors never get direct table access.)
drop policy if exists "guest admin all" on public.guest_submissions;
create policy "guest admin all" on public.guest_submissions for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "messages admin all" on public.messages;
create policy "messages admin all" on public.messages for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- settings: public read (it's what the site displays); admins edit.
-- Except "birthday": the birthday website's settings hold its secret word, so only admins (and the
-- site's server, for /api/birthday) can read that row.
drop policy if exists "settings public read" on public.settings;
create policy "settings public read" on public.settings for select to anon, authenticated using (key <> 'birthday');
drop policy if exists "settings admin all" on public.settings;
create policy "settings admin all" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- pages: everyone reads published pages; admins do everything (including hidden pages)
drop policy if exists "pages public read" on public.pages;
create policy "pages public read" on public.pages for select to anon, authenticated using (published);
drop policy if exists "pages admin all" on public.pages;
create policy "pages admin all" on public.pages for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- history, drafts, analytics, subscribers: admins only (the site's server uses the service key)
drop policy if exists "revisions admin read" on public.revisions;
create policy "revisions admin read" on public.revisions for select to authenticated using (public.is_admin());
drop policy if exists "drafts admin all" on public.drafts;
create policy "drafts admin all" on public.drafts for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "views admin read" on public.page_views;
create policy "views admin read" on public.page_views for select to authenticated using (public.is_admin());
drop policy if exists "subscribers admin all" on public.subscribers;
create policy "subscribers admin all" on public.subscribers for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- redirects: public read (the site needs them), admins edit
drop policy if exists "redirects public read" on public.redirects;
create policy "redirects public read" on public.redirects for select to anon, authenticated using (true);
drop policy if exists "redirects admin all" on public.redirects;
create policy "redirects admin all" on public.redirects for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- albums/photos: everyone sees published albums and their photos; admins edit
drop policy if exists "albums public read" on public.albums;
create policy "albums public read" on public.albums for select to anon, authenticated using (published);
drop policy if exists "albums admin all" on public.albums;
create policy "albums admin all" on public.albums for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "photos public read" on public.photos;
create policy "photos public read" on public.photos for select to anon, authenticated
  using (exists (select 1 from public.albums a where a.id = album_id and a.published));
drop policy if exists "photos admin all" on public.photos;
create policy "photos admin all" on public.photos for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- comments: admins only (public display goes through the server)
drop policy if exists "comments admin all" on public.comments;
create policy "comments admin all" on public.comments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ═══ Media uploads (images for pages, posts, avatar) ═════════════
-- A public bucket: anyone can view files, only admins can upload/replace/delete.
-- Wrapped so that if Supabase ever refuses a storage change, the rest of this
-- script (tables, security rules) still runs. If you see a warning about it,
-- create a public bucket named "media" in Supabase → Storage instead.
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('media', 'media', true, 10485760, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml','image/avif','application/pdf',
    'audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/wav','audio/webm'])
  on conflict (id) do update set public = true,
    -- songs for the birthday site (added later, so existing buckets get them too)
    allowed_mime_types = (select array(select distinct unnest(coalesce(storage.buckets.allowed_mime_types, '{}') || excluded.allowed_mime_types)));

  execute 'drop policy if exists "media public read" on storage.objects';
  execute 'create policy "media public read" on storage.objects for select to anon, authenticated using (bucket_id = ''media'')';
  execute 'drop policy if exists "media admin insert" on storage.objects';
  execute 'create policy "media admin insert" on storage.objects for insert to authenticated with check (bucket_id = ''media'' and public.is_admin())';
  execute 'drop policy if exists "media admin update" on storage.objects';
  execute 'create policy "media admin update" on storage.objects for update to authenticated using (bucket_id = ''media'' and public.is_admin()) with check (bucket_id = ''media'' and public.is_admin())';
  execute 'drop policy if exists "media admin delete" on storage.objects';
  execute 'create policy "media admin delete" on storage.objects for delete to authenticated using (bucket_id = ''media'' and public.is_admin())';
exception when others then
  raise warning 'Media storage setup skipped: %. Create a public bucket named "media" in Supabase → Storage.', sqlerrm;
end
$$;

-- ═══ Starter content (only if the tables are empty) ═════════════
insert into public.projects (title, category, description, tech, url, link_label, sort_order)
select * from (values
  ('Client-Side Web Utilities Suite', 'Web & Browser Utilities',
   'Browser-based utilities including ZIP Creator & Extractor, QR Code Generator, Age Calculator, and File Converter built for quick local use.',
   array['HTML5','CSS3','JavaScript'], '/tools', 'Open the tools', 1),
  ('Responsive Web & Profile Pages', 'Web & Browser Utilities',
   'Clean, responsive web pages with theme toggling, accessible navigation, and low-overhead static delivery.',
   array['Astro','CSS','Vercel'], 'https://lordbismark.me/', 'lordbismark.me', 2),
  ('Monochrome, Portrait & Flyer Work', 'Visual & Photography',
   'Portrait edits, monochrome film-grain silhouettes, flyers, and print-ready layouts crafted for clear visual hierarchy.',
   array['Photoshop','Portraits','Print & Flyers'], '/contact', 'Inquire about work', 3)
) as v(title, category, description, tech, url, link_label, sort_order)
where not exists (select 1 from public.projects);

-- ═══ Account security: sign-in log, security alerts, 2FA backup codes ═══
-- Written only by the site's server (service role). Admins can read their own log.
create table if not exists public.security_events (
  id          bigserial primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  event       text not null,
  session_id  text,
  device      text not null default '',
  city        text not null default '',
  country     text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists security_events_user_idx on public.security_events (user_id, created_at desc);
create unique index if not exists security_events_signin_once on public.security_events (session_id) where event = 'sign_in' and session_id is not null;

-- One-time codes for getting back in if you lose your authenticator. Only hashes are stored.
create table if not exists public.mfa_recovery_codes (
  id          bigserial primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  code_hash   text not null unique,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists mfa_recovery_codes_user_idx on public.mfa_recovery_codes (user_id);

alter table public.security_events    enable row level security;
alter table public.mfa_recovery_codes enable row level security;
revoke all on public.security_events, public.mfa_recovery_codes from anon, authenticated;
grant select on public.security_events to authenticated;
grant all on public.security_events, public.mfa_recovery_codes to service_role;
grant usage, select on all sequences in schema public to service_role;
drop policy if exists "security events read own" on public.security_events;
create policy "security events read own" on public.security_events for select to authenticated
  using (user_id = auth.uid() and public.is_admin());
-- mfa_recovery_codes: no policies on purpose; only the server can touch it.

-- ═══ Birthday website: wishes ═══════════════════════════════════
-- Wishes left on the birthday site (onebismark/birthday), moderated at ctrl.lordbismark.me/birthday.
-- Visitors never touch this table: /api/birthday saves new wishes and shows approved ones (no other details).
create table if not exists public.birthday_wishes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  message     text not null check (char_length(message) between 1 and 280),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at  timestamptz not null default now()
);
create index if not exists birthday_wishes_status_idx on public.birthday_wishes (status, created_at desc);
alter table public.birthday_wishes enable row level security;
revoke all on public.birthday_wishes from anon;
grant select, insert, update, delete on public.birthday_wishes to authenticated;
grant all on public.birthday_wishes to service_role;
drop policy if exists "birthday wishes admin all" on public.birthday_wishes;
create policy "birthday wishes admin all" on public.birthday_wishes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ═══ Make yourself an admin ═════════════════════════════════════
-- 1. Supabase → Authentication → Users → "Add user" (your email + a strong password).
-- 2. Then run, with your email:
--    insert into public.admins (user_id)
--    select id from auth.users where email = 'iamlordbismark@gmail.com'
--    on conflict do nothing;

-- ═══ Refresh the API ════════════════════════════════════════════
-- Tell Supabase's API about new tables right away (fixes "Could not find the
-- table … in the schema cache").
notify pgrst, 'reload schema';

-- Hardening (Supabase security and performance checks). Each step is skipped if its function or
-- table isn't there (the mm_* ones belong to the Markmix Digital site, which shares this database).
do $$
declare stmt text;
begin
  foreach stmt in array array[
    'revoke execute on function public.is_admin() from public, anon',
    'grant execute on function public.is_admin() to authenticated',
    'revoke execute on function public.set_github_login(text) from public, anon',
    'grant execute on function public.set_github_login(text) to authenticated',
    'revoke execute on function public.mm_role() from public, anon',
    'grant execute on function public.mm_role() to authenticated',
    'revoke execute on function public.mm_is_staff() from public, anon',
    'grant execute on function public.mm_is_staff() to authenticated',
    'revoke execute on function public.record_revision() from public, anon, authenticated',
    'revoke execute on function public.mm_audit_trigger() from public, anon, authenticated',
    'alter function public.touch_updated_at() set search_path = ''''',
    'alter function public.mm_core_key(text) set search_path = ''''',
    'alter function public.mm_touch() set search_path = ''''',
    'create index if not exists guest_submissions_post_id_idx on public.guest_submissions (post_id)',
    'create index if not exists mm_payments_lead_id_idx on public.mm_payments (lead_id)',
    'alter policy "admins read self" on public.admins using (user_id = (select auth.uid()))',
    'alter policy "mm staff self" on public.mm_staff using (user_id = (select auth.uid()))',
    'alter policy "security events read own" on public.security_events using ((user_id = (select auth.uid())) and public.is_admin())'
  ] loop
    begin execute stmt; exception when undefined_function or undefined_table or undefined_object then null; end;
  end loop;
end $$;
-- mm_can_edit stays callable by everyone: the public read rules on mm_pages and mm_projects use it.

-- ── MXPass (the password manager app) ─────────────────────────────
-- Anonymous usage counts: one row per day, platform and app version. No IDs, no IPs, nothing per person.
-- Apps that have "Check for updates" on ask once a day; the first ask from a new install counts as an install.
create table if not exists public.mxpass_usage (
  day       date not null default current_date,
  platform  text not null check (platform in ('web', 'android', 'windows')),
  version   text not null check (version ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  active    integer not null default 0,
  installs  integer not null default 0,
  primary key (day, platform, version)
);
alter table public.mxpass_usage enable row level security;
drop policy if exists "mxpass usage admin read" on public.mxpass_usage;
create policy "mxpass usage admin read" on public.mxpass_usage for select to authenticated using (public.is_admin());
grant all on public.mxpass_usage to service_role;
grant select on public.mxpass_usage to authenticated;

create or replace function public.mxpass_count(p_platform text, p_version text, p_new boolean)
returns void language sql security definer set search_path = public as $$
  insert into public.mxpass_usage (day, platform, version, active, installs)
  values (current_date, p_platform, p_version, 1, case when p_new then 1 else 0 end)
  on conflict (day, platform, version) do update
    set active = public.mxpass_usage.active + 1,
        installs = public.mxpass_usage.installs + case when p_new then 1 else 0 end;
$$;
revoke all on function public.mxpass_count(text, text, boolean) from public, anon, authenticated;
grant execute on function public.mxpass_count(text, text, boolean) to service_role;
-- MXPass feedback is saved in public.messages with source = 'mxpass' (shows in the dashboard's Messages).

-- MXPass cloud sign-in hand-off (see src/lib/mxpass-oauth.ts). One-time codes wait here at most 10 minutes.
create table if not exists public.mxpass_oauth (
  state_hash text primary key check (state_hash ~ '^[0-9a-f]{64}$'),
  provider   text not null check (provider in ('gdrive', 'dropbox', 'onedrive')),
  code       text,
  error      text,
  created_at timestamptz not null default now()
);
alter table public.mxpass_oauth enable row level security;
revoke all on public.mxpass_oauth from anon, authenticated;
grant all on public.mxpass_oauth to service_role;
