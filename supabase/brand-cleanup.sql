-- ════════════════════════════════════════════════════════════════════════════
-- OPTIONAL one-time tidy-up: keep lordbismark.me personal.
--
-- Page titles on lordbismark.me used to end in "• Markmix Digital", which tells Google the
-- personal site is the company's site. This changes ONLY the titles (and the old names
-- "Markmix Studios" / "Markmix Studios Limited" in descriptions). Nothing is deleted, and the
-- company pages (company, services, contact-company) are left alone: they now redirect to the
-- Markmix Digital website.
--
-- How: Supabase → SQL Editor. Run the PREVIEW first; if the "after" column looks right,
-- run the UPDATE part. You can also just edit titles by hand in Dashboard → Pages.
-- ════════════════════════════════════════════════════════════════════════════

-- 1) PREVIEW (changes nothing)
select slug, title as before,
       regexp_replace(replace(replace(title, ' • Markmix Digital', ''), ' • Markmix Studios', ''), ' — Markmix Digital$', ' — Lord Bismark') as after
from public.pages
where slug not in ('company', 'services', 'contact-company')
  and (title like '%• Markmix%' or title like '% — Markmix Digital')
order by slug;

-- 2) UPDATE (run after checking the preview)
begin;
update public.pages
set title = regexp_replace(replace(replace(title, ' • Markmix Digital', ''), ' • Markmix Studios', ''), ' — Markmix Digital$', ' — Lord Bismark')
where slug not in ('company', 'services', 'contact-company')
  and (title like '%• Markmix%' or title like '% — Markmix Digital');
update public.pages
set description = replace(replace(description, 'Markmix Studios Limited', 'Markmix Digital'), 'Markmix Studios', 'Markmix Digital')
where description like '%Markmix Studios%';
commit;
