-- ═══════════════════════════════════════════════════════════════
-- lordbismark.me — Supabase schema
-- Run this once in Supabase → SQL Editor → New query → Run.
-- Safe to re-run: it only creates what's missing.
-- ═══════════════════════════════════════════════════════════════

-- ── Admins ──────────────────────────────────────────────────────
-- Anyone listed here can use /cms-dashboard and /guest-admin.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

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
  key        text primary key check (key in ('site', 'theme', 'home', 'tools', 'blog', 'projects_page')),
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

-- ═══ Table access for the Data API ══════════════════════════════
-- Newer Supabase projects don't automatically expose new tables to the
-- API roles. Grant access explicitly; the RLS policies below still decide
-- which rows each role can actually see or change.
grant usage on schema public to anon, authenticated;
grant select on public.posts, public.projects, public.settings, public.pages to anon;
grant select, insert, update, delete on public.posts, public.projects,
  public.guest_submissions, public.messages, public.settings, public.pages to authenticated;
grant select on public.admins to authenticated;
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

-- admins: a signed-in user can only see whether they themselves are an admin
drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins for select to authenticated using (user_id = auth.uid());

-- posts: everyone reads published; admins do everything
drop policy if exists "posts public read" on public.posts;
create policy "posts public read" on public.posts for select to anon, authenticated using (status = 'published');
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

-- settings: public read (it's what the site displays); admins edit
drop policy if exists "settings public read" on public.settings;
create policy "settings public read" on public.settings for select to anon, authenticated using (true);
drop policy if exists "settings admin all" on public.settings;
create policy "settings admin all" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- pages: everyone reads published pages; admins do everything (including hidden pages)
drop policy if exists "pages public read" on public.pages;
create policy "pages public read" on public.pages for select to anon, authenticated using (published);
drop policy if exists "pages admin all" on public.pages;
create policy "pages admin all" on public.pages for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ═══ Media uploads (images for pages, posts, avatar) ═════════════
-- A public bucket: anyone can view files, only admins can upload/replace/delete.
-- Wrapped so that if Supabase ever refuses a storage change, the rest of this
-- script (tables, security rules) still runs. If you see a warning about it,
-- create a public bucket named "media" in Supabase → Storage instead.
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('media', 'media', true, 10485760, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml','image/avif','application/pdf'])
  on conflict (id) do update set public = true;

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
