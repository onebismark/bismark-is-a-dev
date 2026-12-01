# lordbismark.me

Personal site of **Bismark Agyapong (Lord Bismark)**: web developer, photographer, IT student at KNUST and founder of Markmix Digital.

Built with [Astro](https://astro.build) (Vite), deployed on Vercel, with a Supabase backend for the blog, projects, forms and dashboards.

```bash
npm install
npm run dev      # local site at http://localhost:4321
npm run build    # production build
npm run check    # type-check
```

Backend setup (Supabase + environment variables): see **[SETUP.md](SETUP.md)**.

## Where things live

| Path | What it is |
| --- | --- |
| `src/pages/` | One file per page. The file name is the URL (`about.astro` → `/about`) |
| `src/pages/index.astro` | The landing page |
| `src/data/profile.ts` | Your details used on the landing page (bio, now, projects, tools, setup). Edit here |
| `src/layouts/Layout.astro` | Shared `<head>`, SEO tags, nav and footer |
| `src/styles/global.css` | Theme colours (dark default, off-white light), fonts, shared styles |
| `src/pages/tools/` | The browser tools (QR, ZIP creator/extractor, age calculator) |
| `src/pages/blog/` | Blog list and post pages (from Supabase) |
| `src/pages/api/` | Contact and guest-post form endpoints |
| `src/components/admin/` | The dashboard app used by `/cms-dashboard` and `/guest-admin` |
| `supabase/schema.sql` | Database tables and security rules |
| `public/` | Files served as-is (avatar, robots.txt, humans.txt) |
