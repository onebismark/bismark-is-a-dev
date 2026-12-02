# lordbismark.me

Personal site of **Bismark Agyapong (Lord Bismark)**: web developer, photographer, IT student at KNUST and founder of Markmix Digital.

Built with [Astro](https://astro.build) (Vite), deployed on Vercel, with a Supabase backend for the blog, projects, forms and dashboards.

```bash
npm install
npm run dev      # local site at http://localhost:4321
npm run build    # production build
npm run check    # type-check
npm test         # database permission tests (in-memory Postgres)
```

Backend setup (Supabase + environment variables): see **[SETUP.md](SETUP.md)**.

**Almost everything is editable at `/dashboard`, with no code changes needed.**

## Where things live

| Path | What it is |
| --- | --- |
| `src/pages/` | One file per page. The file name is the URL (`about.astro` → `/about`) |
| `src/pages/index.astro` | The landing page layout (its text comes from the dashboard) |
| `src/pages/[...slug].astro` | Serves every editable page (About, Now, …) and new pages made in the dashboard |
| `src/content/defaults.ts` | Built-in default text for the homepage, menu, footer, etc. (overridden by dashboard edits) |
| `src/content/seed-pages.json` | Built-in default versions of the editable pages |
| `src/layouts/Layout.astro` | Shared `<head>`, SEO tags, nav and footer |
| `src/styles/global.css` | Theme colours (dark default, off-white light), fonts, shared styles |
| `src/pages/tools/` | The browser tools (QR, ZIP creator/extractor, file converter, age calculator) |
| `src/pages/photography/` | Photography albums and the photo viewer |
| `src/pages/blog/` | Blog list and post pages (from Supabase) |
| `src/pages/api/` | Contact and guest-post form endpoints |
| `src/components/admin/` | The dashboard app at `/dashboard` |
| `supabase/schema.sql` | Database tables and security rules |
| `tests/db.test.mjs` | Checks the security rules (`npm test`, also run on every pull request) |
| `.github/workflows/` | Pull-request checks, hourly uptime check, weekly backup and weekly report |
| `public/` | Files served as-is (avatar, robots.txt, humans.txt) |
