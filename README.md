# lordbismark.me

Personal site of **Lord Bismark**: web developer, photographer, IT student at KNUST and founder of Markmix Digital.

Built with [Astro](https://astro.build) (Vite), deployed on Vercel, with a Supabase backend for the blog, projects, forms and dashboards.

**Almost everything is editable from the dashboard at [ctrl.lordbismark.me](https://ctrl.lordbismark.me), with no code changes needed.** (`lordbismark.me/dashboard` sends you there.)

```bash
npm install
npm run dev      # local site at http://localhost:4321
npm run build    # production build
npm run check    # type-check
npm test         # database permission tests (in-memory Postgres)
```

Backend setup (Supabase, environment variables, the dashboard's address, sign-in, backups): see **[SETUP.md](SETUP.md)**.

## What's on the site

- **Pages:** home, about, now, projects, photography albums, blog (with comments and RSS), learning log (`/til`), CV (`/cv`, also as a PDF), links page (`/links`), search, plus any page made in the dashboard
- **Forms:** contact, guest posts and newsletter sign-up, with spam protection
- **Link previews:** a share card made for every page (`/api/og`), or a picture from the media library, all set in Dashboard → Share previews
- **Drafts and previews:** see a page with unsaved changes at `/preview/<page>` before publishing (admins only)

### Other sites on this address

These have their own repos and deployments. lordbismark.me only passes the address through (`integrations/dashboard-host.mjs`):

| Address | What it is | Repo |
| --- | --- | --- |
| `lordbismark.me/birthday` | Birthday site, edited at ctrl.lordbismark.me/birthday | onebismark/birthday |
| `lordbismark.me/mxdrive` | MX Drive, a private encrypted drive | onebismark/mxdrive (private) |

### Short links and moved pages

| From | Goes to |
| --- | --- |
| `/chat` | Blacksky profile |
| `/md` | The Markmix Digital website |
| `/self-mastery` | reset.lordbismark.me (private) |
| `/tools`, the browser tools, `/services`, the company pages | Their new home on the Markmix Digital website (list in `src/lib/moved.mjs`) |
| `/tools/mxpass` | A "MXPass has moved" page that lets people save vaults kept in this browser, then sends them on |

### Server routes used by other apps

- `/api/birthday`: content and wishes for the birthday site
- `/api/mxpass/…`: MXPass's update check, feedback and cloud sign-in helper (`src/lib/mxpass.ts`, `src/lib/mxpass-oauth.ts`). The sign-in helper needs the `MXPASS_*` keys described in the MXPass README.

## Where things live

| Path | What it is |
| --- | --- |
| `src/pages/` | One file per page. The file name is the URL (`links.astro` → `/links`) |
| `src/pages/index.astro` | The landing page layout (its text comes from the dashboard) |
| `src/pages/[...slug].astro` | Serves every editable page (About, Now, …) and new pages made in the dashboard |
| `src/pages/preview/` | Admin-only previews of unsaved changes |
| `src/content/defaults.ts` | Built-in default text for the homepage, menu, footer, etc. (overridden by dashboard edits) |
| `src/content/seed-pages.json` | Built-in default versions of the editable pages |
| `src/layouts/Layout.astro` | Shared `<head>`, SEO tags, nav and footer |
| `src/styles/global.css` | Theme colours (dark default, off-white light), fonts, shared styles |
| `src/pages/photography/`, `src/pages/blog/`, `src/pages/projects/` | Albums, posts and projects (from Supabase) |
| `src/pages/api/` | Forms, share images, previews, publishing, and the routes above |
| `src/components/admin/` | The dashboard app |
| `integrations/dashboard-host.mjs` | The dashboard's own address, pass-throughs, short links, moved pages and security headers |
| `supabase/schema.sql` | Database tables and security rules |
| `tests/db.test.mjs` | Checks the security rules (`npm test`, also run on every pull request) |
| `.github/workflows/` | Pull-request checks, hourly uptime check, weekly backup and weekly report |
| `public/` | Files served as-is (robots.txt, humans.txt) |

The Markmix Digital website shares this site's Supabase project (its tables start with `mm_`) and has its own repo, Markmix-Digital/website. From the dashboard, one switch opens it at ctrl.lordbismark.me/md.
