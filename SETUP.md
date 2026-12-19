# Setting up the backend (dashboards, blog, forms)

The site works without any of this: every page loads, and the blog and projects show their built-in content. Follow these steps to switch on the dashboards, database-backed blog and projects, and saved form submissions. It takes about 10 minutes.

## 1. Create a Supabase project (free)

1. Go to <https://supabase.com>, sign in with GitHub, and click **New project**.
2. Name it `lordbismark`, set a database password (save it somewhere safe), and pick the region closest to Ghana (for example **West EU (Ireland)** or **Central EU (Frankfurt)**).
3. Wait about a minute for it to finish.

## 2. Create the tables

1. In Supabase, open **SQL Editor → New query**.
2. Paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. (Already ran it before? Run it again: it adds the new `settings` and `pages` tables and the `media` image bucket, and keeps your existing data.)
   This creates the tables, the security rules, and your three current projects. It's safe to run again later.

## 3. Create your admin login

1. Go to **Authentication → Users → Add user → Create new user**. Enter your email and a strong password, and tick **Auto confirm user**.
2. Go back to **SQL Editor** and run this, using your email:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'iamlordbismark@gmail.com'
   on conflict do nothing;
   ```

3. Under **Authentication → Sign In / Providers**, turn **off** "Allow new users to sign up". Only accounts you create can log in.
4. Under **Authentication → URL Configuration**, set **Site URL** to `https://lordbismark.me` and add `https://lordbismark.me/**` to **Redirect URLs**. This makes "Forgot password" emails link back to your site.

## 4. Add the keys to Vercel

In Supabase, open **Project Settings → API** (or **API Keys**) and copy the values below. Then in **Vercel → your project → Settings → Environment Variables**, add:

| Name | Value | Where it's used |
| --- | --- | --- |
| `PUBLIC_SUPABASE_URL` | Project URL, like `https://abcd.supabase.co` | Everywhere |
| `PUBLIC_SUPABASE_ANON_KEY` | The **anon / publishable** key | Blog, projects, dashboard login |
| `SUPABASE_SERVICE_ROLE_KEY` | The **service_role / secret** key. ⚠️ Keep this private. | Server only: saving form submissions |
| `RESEND_API_KEY` | Your existing Resend key | Email notifications |
| `CONTACT_TO_EMAIL` | `iamlordbismark@gmail.com` (optional) | Where notifications go |

Then **redeploy** (Deployments → ⋯ → Redeploy).

## 4b. Optional: instant publishing

Edits go live within about a minute on their own. To make the dashboard's **Publish now** refresh every page immediately, add one more variable in Vercel and redeploy:

| Name | Value |
| --- | --- |
| `ISR_BYPASS_TOKEN` | Any random string of 32+ characters (use a password generator) |

## 5. Use it

- **`/dashboard`**: edit the whole site without touching code.
  - **Homepage**: every text, button, card and list on the homepage; show or hide sections.
  - **Pages**: About, Now, Uses, Services, Contact, FAQ, Privacy, Terms and the rest. Click text in the **Visual** editor to change it, or use the **HTML/CSS** tabs. Create new pages, hide pages, or restore the original.
  - **Blog / Projects / Tools**: posts, projects, the tools list, and each page's heading text.
  - **Site & navigation**: logo text, profile picture, top menu, footer columns, social links, copyright, SEO defaults.
  - **Colours**: background, card, text and accent colours for dark and light mode.
  - **Media library**: upload images and use them anywhere.
  - **Guest posts / Messages**: your inbox. Reply by email straight from the dashboard.
  - **Subscribers**: newsletter list (double opt-in) with CSV export. Send a post to subscribers from the post editor.
  - **Auto-replies**: automatic emails to people who use your forms, plus your email signature.
  - **Analytics**: views per day, top pages and referrers (no cookies, no IP addresses).
  - **Redirects**: send old addresses to new ones (changing a page's URL adds one automatically).
  - **History & Preview**: every page, post and settings section keeps its last 50 versions, and **Preview** shows unsaved changes on the real site, visible only to you.
  - **Account**: password, two-factor login, and a one-click backup download.
- Old links to `/cms-dashboard` and `/guest-admin` redirect to `/dashboard`.
  - **Photography**: albums and photos for `/photography`, with captions, descriptions and cover photos.
  - **Comments**: approve, reply to or remove blog comments.
  - **Blog editor**: a visual editor (headings, lists, links, images), with Markdown and Preview tabs, and SEO fields with Google and share previews.
  - **Colours**: a live readability check warns when text would be hard to read.
- Approving a guest post turns it into a **draft** blog post credited to the author. Review it, then click **Publish**.
- Published posts appear at `/blog` within about a minute. Pages are cached at Vercel's edge, so visitors still get instant loads.

## Extra features: one-time setup

After merging, **re-run `supabase/schema.sql`** once more (it adds history, previews, analytics, subscribers and redirects, and keeps your data). Then:

| Feature | What to do |
| --- | --- |
| **Spam protection** (contact, guest and newsletter forms) | Create a free widget at Cloudflare → Turnstile (add `lordbismark.me`). In Vercel add `PUBLIC_TURNSTILE_SITE_KEY` (site key) and `TURNSTILE_SECRET_KEY` (secret key), then redeploy. Without these, the forms work as before. |
| **Emails to visitors** (auto-replies, newsletter, replies from the dashboard) | Resend can only email *other people* once your domain is verified: Resend → Domains → add `lordbismark.me` and add the DNS records it shows. Your `RESEND_API_KEY` is already set. |
| **Weekly backups** | See *Weekly backups* below (includes a restore drill each week). |
| **Library updates** | Automatic: Dependabot opens a pull request on Tuesdays with grouped updates (and right away for security fixes). Merge when the checks are green. |
| **Two-factor login** | Dashboard → Account → Set up two-factor login, then scan the QR code with an authenticator app. |
| **Instant "Publish now"** | Optional: `ISR_BYPASS_TOKEN` (see 4b above). |

Analytics, RSS (`/rss.xml`), search (`/search`), share images, edit history, previews, scheduled posts, redirects, image resizing and the editable 404 page need no setup.

### Photography, comments, reports and alerts

After merging, **re-run `supabase/schema.sql`** (adds albums, photos, comments and post SEO fields; your data is kept). Then:

| Feature | What to do |
| --- | --- |
| **Photography** (`/photography`) | Dashboard → Photography → New album → Upload photos. Each photo becomes a fast thumbnail plus a full-size WebP automatically. Add a short description (alt text) to every photo. If you've customised the top menu, add a "Photography → /photography" link under Site & navigation. |
| **File Converter** (`/tools/file-converter`) | Nothing to do. If you've customised the Tools list, add it there (link `/tools/file-converter`). |
| **Comments** | Readers comment under each post; approve, reply or mark spam under Dashboard → Comments. You get an email for each new comment. |
| **Weekly email report** | Make up a long random password (e.g. from a password generator) and add it as `CRON_SECRET` in **Vercel** (Environment Variables, then redeploy) **and** in **GitHub** (Settings → Secrets and variables → Actions). The report arrives every Monday; test it any time under Actions → Weekly report → Run workflow. |
| **Pull request checks** | Automatic: every pull request runs the database tests, type check and a full build. Optional: Settings → Branches → add a rule for `main` with "Require status checks to pass" → `checks`. |
| **Uptime alerts** | Automatic: every hour GitHub checks the key pages; if any fail, it opens an issue titled "Site problem" (you get an email) and closes it when they're back. Make sure you're *Watching* the repo (top of the repo page → Watch → All activity, or at least Issues). |
| **Backup token reminder** | Automatic: a month before `BACKUP_REPO_TOKEN` expires, an issue tells you how to renew it. |

### Search engines, favicon and account security

After merging, **re-run `supabase/schema.sql`** (adds the sign-in log and 2FA backup codes; your data is kept). Then:

| Feature | What to do |
| --- | --- |
| **Favicon & app icon** | Automatic: made from your logo letters and colours. Change the letters, or upload your own square PNG (512×512+), under Dashboard → Site & navigation → *Icon, Google & search engines*. |
| **Google Search Console** | Go to [search.google.com/search-console](https://search.google.com/search-console) → Add property → **URL prefix** → `https://lordbismark.me` → choose **HTML tag** → copy it into Dashboard → Site & navigation → *Google Search Console code* → Save → back in Search Console click **Verify**. Then open **Sitemaps** and submit `sitemap-index.xml`. |
| **Bing Webmaster Tools** (also feeds DuckDuckGo, Yahoo, ChatGPT search) | [bing.com/webmasters](https://www.bing.com/webmasters) → Add site → choose **Import from Google Search Console** (easiest), or the meta tag option and paste it into *Bing Webmaster code*. |
| **IndexNow** (instant indexing on Bing, Yandex and others) | Automatic: every time you publish, the changed pages are sent. Uses a key made from your server secret, served at `/indexnow-key.txt`. Optional: set your own `INDEXNOW_KEY` (8–128 letters/numbers) in Vercel. |
| **SEO checker** | Dashboard → SEO checker lists every page with title, description, heading, alt-text and duplicate problems, with a **Fix** button for each. |
| **Security emails & sign-in log** | Automatic (needs `RESEND_API_KEY`): emails when your password, sign-in email or 2FA changes, when backup codes are made or used, and for sign-ins from a new device or country. See them under Account → Recent activity. |
| **2FA backup codes** | Account → Two-factor login → **Create backup codes**. Save them somewhere safe (a password manager or printed). On the 2FA screen, "Lost your phone? Use a backup code" removes the lost authenticator so you can set up a new one. |
| **Password rules** | New passwords need 10+ characters, must not be weak, and are checked against known data breaches (only an anonymous 5-character fragment of a scrambled version is sent). Recommended in Supabase → Authentication, in the **Email** provider settings: turn on **Secure password change** and **Secure email change**, and set **Minimum password length** to 10. |
| **Auto sign-out** | Account → Auto sign-out (default 1 hour of inactivity; "Never" turns it off). |
| **Install the dashboard as an app** | On your phone open `lordbismark.me/dashboard` → browser menu → **Add to Home Screen** / **Install app**. |
| **Keyboard shortcuts** | Press `?` in the dashboard. `Ctrl/⌘ K` searches everything; `Ctrl/⌘ S` saves. |

## Dashboard on its own address (ctrl.lordbismark.me)

The dashboard can live at **https://ctrl.lordbismark.me** instead of lordbismark.me/dashboard. Do the steps **in this order**, so the old address never points at a domain that isn't ready:

1. **Vercel → your project → Settings → Domains → Add** `ctrl.lordbismark.me`.
2. **DNS** (where you bought lordbismark.me): add the record Vercel shows, usually **CNAME**, name `ctrl`, value `cname.vercel-dns.com`. Wait until Vercel shows it as **Valid**.
3. **Supabase → Authentication → URL Configuration → Redirect URLs → Add** `https://ctrl.lordbismark.me/**`. Sign-in links and password-reset emails need this.
4. **Vercel → Settings → Environment Variables → Add** `DASHBOARD_HOST` = `ctrl.lordbismark.me` (Production), then **Redeploy**.

After that:
- `ctrl.lordbismark.me` opens the dashboard; `lordbismark.me/dashboard` (and old bookmarks or email links) redirect there.
- Public pages asked for on `ctrl.` go to the main site, and search engines are told never to list `ctrl.`.
- Browsers keep logins per address, so **sign in once more** on the new address (and re-install the dashboard app on your phone if you installed it).

To undo it, delete the `DASHBOARD_HOST` variable and redeploy.

## Markmix Digital: one switch away

The company has its own website (Markmix-Digital/website). Its dashboard also opens inside this one:

- Click **Markmix Digital** in the switch at the top of the dashboard menu, or go to **ctrl.lordbismark.me/md** (sections at `/md/leads`, `/md/work` …). You're already signed in; there you're the super admin.
- The number on the switch counts new Markmix quote requests.
- The Markmix pages and tools moved off this site and redirect there: `/tools`, `/services`, `/company`, `/contact-company`, `/mxpass`. **MXPass** moved too: `/tools/mxpass` here is a "moved" page that helps people take vaults saved in their browser with them.
- Set `PUBLIC_MARKMIX_URL` in Vercel if the Markmix site gets its own domain (default `https://markmix-digital.vercel.app`), then redeploy.
- Optional: `supabase/brand-cleanup.sql` removes "• Markmix Digital" from old page titles here (preview first; it only changes titles).

## Birthday website

The birthday site (repo onebismark/birthday) is run from **ctrl.lordbismark.me/birthday** (under **Other sites** in the dashboard menu):

- **Wishes:** approve, hide or delete the wishes people leave. Approved wishes appear on the site from the birthday on, for as many days as you choose. The number in the menu counts wishes waiting for you. You get an email for each new wish (can be turned off).
- **Page, photos & song:** the date, main photo, all the text, the gallery, the birthday song and the secret word. Saving makes it live straight away.
- The birthday site loads all of this from `lordbismark.me/api/birthday`. Its settings row is private (only admins and the site's server can read it), because it holds the secret word. When the secret word is on, the API sends nothing until the right word is given.
- Songs are uploaded in the **Media library** (MP3/M4A, up to 10 MB).
- It opens at **lordbismark.me/birthday**: this site passes `/birthday` and its files (`/birthday/…`) through to the birthday repo's own Vercel deployment (`BIRTHDAY_ORIGIN`, default `https://lb-birthday.vercel.app`). On ctrl.lordbismark.me, `/birthday` is the dashboard section instead.
- `PUBLIC_BIRTHDAY_URL` (default `https://lordbismark.me/birthday`) is only used for the dashboard's "View site" links.
- **One-time:** run the newest `supabase/schema.sql` in Supabase → SQL Editor (adds the wishes table, keeps the birthday settings private and allows song uploads).

## "Verify you are human" on the dashboard sign-in (Cloudflare Turnstile)

Blocks bots on sign-in, email sign-in links and password resets. Supabase checks every token itself, so bots that skip the page and call the login API directly are blocked too. Do the steps **in this order**; doing step 3 first would block your own sign-in:

1. **Cloudflare → Turnstile → Add widget** (or edit your existing one). Hostnames: `lordbismark.me` **and** `ctrl.lordbismark.me`. Widget mode: **Managed**. Copy the **Site key** and **Secret key**.
2. **Vercel → Settings → Environment Variables**: set `PUBLIC_TURNSTILE_SITE_KEY` (site key) and `TURNSTILE_SECRET_KEY` (secret key, also protects the contact, guest and newsletter forms) → **Redeploy**. Open ctrl.lordbismark.me and check that the "Verify you are human" box appears.
3. **Supabase → Authentication → Attack Protection → Enable CAPTCHA protection** → provider **Turnstile by Cloudflare** → paste the **Secret key** → Save.

Locked out? Turn the Supabase switch from step 3 off, sign in, then fix the keys.

## Sign in with GitHub (your account only)

Adds **Continue with GitHub** to the dashboard sign-in, for **one** GitHub account. Three locks keep everyone else out:
- New sign-ups are switched off.
- Only accounts in the `admins` table can read or change anything.
- The dashboard rejects any GitHub username other than yours.

Two-factor login still applies after GitHub.

1. **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**
   - Application name: `lordbismark dashboard`
   - Homepage URL: `https://ctrl.lordbismark.me`
   - Authorization callback URL: copy it from Supabase → Authentication → Sign In / Providers → **GitHub** (it looks like `https://<your-project>.supabase.co/auth/v1/callback`)
   - Register, then **Generate a new client secret**.
2. **Supabase → Authentication → Sign In / Providers → GitHub**: turn it on, paste the **Client ID** and **Client secret**, Save.
3. **Supabase → Authentication → Sign In / Providers** (user sign-up settings): turn **off** "Allow new users to sign up" and turn **on** "Allow manual linking". Save.
4. **Vercel → Settings → Environment Variables**: add `PUBLIC_GITHUB_LOGIN` = your GitHub username (e.g. `onebismark`), then **Redeploy**.
5. Sign in with your email and password → **Account → Sign-in methods → Connect GitHub** → approve on GitHub.

**Optional: skip the 2FA code for GitHub sign-ins.** After re-running `supabase/schema.sql`, sign in with email + password + 2FA code, then tick **Account → Sign-in methods → "Skip the 2FA code when I use Continue with GitHub"**. GitHub then counts as your second step, so keep two-factor login on in your GitHub account. Email/password sign-ins still ask for the code. If a different GitHub account is ever connected to your login, the code is required again automatically.

From then on, use **Continue with GitHub** on the sign-in page. To remove it: Account → Sign-in methods → Disconnect GitHub, and delete `PUBLIC_GITHUB_LOGIN`.

## Weekly backups

Every Monday a GitHub Action exports all your content and every picture in the media library, and saves them in a separate **private** repo (`onebismark/site-backups`): one file per week plus a `media/` folder, kept forever. Nothing is attached to the workflow run itself, because this repo is public.

1. **Create the backup repo:** on GitHub, click **+ → New repository**. Name it `site-backups`, choose **Private**, tick **Add a README file**, then click **Create repository**.
2. **Create a token that can write to it:** go to your GitHub profile picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - Name: `site backups`. Expiration: 1 year (set a reminder to renew it).
   - Repository access: **Only select repositories** → `onebismark/site-backups`.
   - Permissions → Repository permissions → **Contents: Read and write**.
   - Click **Generate token** and copy it (it's shown once).
3. **Add three secrets to this repo** (`bismark-is-a-dev` → Settings → Secrets and variables → Actions → New repository secret):
   - `SUPABASE_URL`: your Supabase project URL (same as `PUBLIC_SUPABASE_URL` in Vercel)
   - `SUPABASE_SERVICE_ROLE_KEY`: your `sb_secret_…` key
   - `BACKUP_REPO_TOKEN`: the token from step 2
4. **Test it:** Actions → **Weekly backup** → **Run workflow**. After the green ✓, `site-backups` contains `latest.json` and a `2026/` folder.

**Restore drill (automatic):** after saving each backup, the same run loads it into a throwaway copy of the database (both sites' tables, built from `supabase/schema.sql` and the Markmix `markmix.sql`) and checks every row goes back in. If that ever fails, an issue labelled **backup-problem** tells you; the backup itself is still saved. Run it yourself on any backup file with `node scripts/restore-check.mjs path/to/backup.json`.

## Troubleshooting

Open **`/api/health`** on your site. It shows (yes/no only, never the keys themselves):

- whether each environment variable is present in that deployment,
- whether `/blog` can read published posts, and whether the forms can save.

Common fixes:

- **Blog shows no posts but the dashboard works:** re-run `supabase/schema.sql`. Newer Supabase projects don't expose new tables to visitors until they're granted access, and the script now does that.
- **Env vars "missing":** in Vercel, tick **Production** *and* **Preview** for each variable, then redeploy.
- **A new post isn't showing yet:** `/blog` is cached for 60 seconds. Wait a minute and refresh twice.

## Local development

```bash
npm install
cp .env.example .env   # fill in the same values
npm run dev            # http://localhost:4321
```

## How it fits together

- **Content** lives in Supabase (`settings`, `pages`, `posts`, `projects` and the `media` bucket). The site's original content is built in (`src/content/`), and anything you haven't edited shows that original version, so the site never breaks even if the database is unreachable.
- **Pages** are HTML rendered by Astro (which runs on Vite) and cached at Vercel's edge, with no JavaScript framework on public pages.
- **Instant navigation**: links are prefetched as they scroll into view, and Chromium browsers fully prerender them (Speculation Rules), so clicks open immediately. Other browsers get prefetching plus smooth view transitions.
- **Every page** renders on Vercel and is cached for 60 seconds (ISR), so edits appear within a minute, or instantly with **Publish now**.
- **`/api/contact`, `/api/guest`** validate input, save to Supabase with the service key, and email you through Resend.
- **Security**: row-level security means visitors can only read *published* posts and projects. Messages and submissions are only readable by accounts in the `admins` table.


## MXPass

MXPass now lives only on the Markmix Digital website, at `/tools/mxpass` (built and updated there).
On this site, `lordbismark.me/tools/mxpass` is a small "moved" page: if the browser has vaults saved by the
old MXPass here, it offers them as downloads (still encrypted), otherwise it goes straight to the new address.
`/mxpass` redirects there too. `public/tools/mxpass-sw.js` retires the old offline copy in visitors' browsers.
