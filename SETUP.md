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

- **`/cms-dashboard`**: edit the whole site without touching code.
  - **Homepage**: every text, button, card and list on the homepage; show or hide sections.
  - **Pages**: About, Now, Uses, Services, Contact, FAQ, Privacy, Terms and the rest. Click text in the **Visual** editor to change it, or use the **HTML/CSS** tabs. Create new pages, hide pages, or restore the original.
  - **Blog / Projects / Tools**: posts, projects, the tools list, and each page's heading text.
  - **Site & navigation**: logo text, profile picture, top menu, footer columns, social links, copyright, SEO defaults.
  - **Colours**: background, card, text and accent colours for dark and light mode.
  - **Media library**: upload images and use them anywhere.
  - **Guest posts / Messages**: your inbox.
- **`/guest-admin`**: the same dashboard, opened straight on guest submissions.
- Approving a guest post turns it into a **draft** blog post credited to the author. Review it, then click **Publish**.
- Published posts appear at `/blog` within about a minute. Pages are cached at Vercel's edge, so visitors still get instant loads.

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
