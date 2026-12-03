import { useEffect, useState } from 'preact/hooks';
import { db } from './db';
import type { Nav } from './AdminApp';
import { defaults } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import seedPages from '../../content/seed-pages.json';
import { siteUrl } from './hosts';

type Level = 'error' | 'warn' | 'ok';
interface Issue { level: Level; text: string }
interface Row { kind: 'Page' | 'Post' | 'Album' | 'Site'; name: string; url: string; title: string; description: string; issues: Issue[]; open: () => void }

const textOf = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim();
const wordsIn = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function titleIssues(t: string): Issue[] {
  if (!t.trim()) return [{ level: 'error', text: 'No title.' }];
  if (t.length > 60) return [{ level: 'warn', text: `Title is ${t.length} characters; Google shows about 60, so the end gets cut off.` }];
  if (t.length < 20) return [{ level: 'warn', text: `Title is short (${t.length} characters). Add a few descriptive words.` }];
  return [];
}
function descIssues(d: string, auto: boolean): Issue[] {
  if (!d.trim()) return [{ level: 'warn', text: auto ? 'No description: one is made from the page text, but a hand-written one usually gets more clicks.' : 'No description.' }];
  if (d.length > 160) return [{ level: 'warn', text: `Description is ${d.length} characters; keep it under 160 so it isn't cut off.` }];
  if (d.length < 70) return [{ level: 'warn', text: `Description is short (${d.length} characters). Aim for 120–160.` }];
  return [];
}

/** Checks every page, post and album for common search-engine problems. */
export function Seo({ nav }: { nav: Nav }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<'problems' | 'all'>('problems');

  useEffect(() => {
    const c = db()!;
    Promise.all([
      c.from('settings').select('key,value').in('key', ['site', 'home']),
      c.from('pages').select('slug,title,description,noindex,published,body_html'),
      c.from('posts').select('id,slug,title,excerpt,content,status,seo_title,seo_description,cover_url'),
      c.from('albums').select('id,slug,title,description,published,photos(alt)'),
    ]).then(([settings, pages, posts, albums]) => {
      const saved = Object.fromEntries((settings.data ?? []).map((r: any) => [r.key, r.value]));
      const site = merge(defaults.site, saved.site ?? {}) as typeof defaults.site;
      const home = merge(defaults.home, saved.home ?? {}) as typeof defaults.home;
      const out: Row[] = [];

      // Site-wide
      const siteIssues: Issue[] = [];
      if (!site.googleVerification) siteIssues.push({ level: 'warn', text: 'Google Search Console isn\'t connected. Add the code in Site & navigation → "Icon, Google & search engines" to see how you rank and get alerts.' });
      if (!site.bingVerification) siteIssues.push({ level: 'warn', text: 'Bing Webmaster Tools isn\'t connected (also covers DuckDuckGo and Yahoo).' });
      if (!site.socials.length) siteIssues.push({ level: 'warn', text: 'Add your social profiles so Google can link them to you.' });
      if (!site.jobTitle) siteIssues.push({ level: 'warn', text: 'Add your job title so Google can describe you.' });
      out.push({ kind: 'Site', name: 'Whole site', url: '/', title: site.defaultTitle, description: site.description, issues: [...siteIssues, ...descIssues(site.description, false)], open: () => nav.go('site') });
      out.push({ kind: 'Page', name: 'Homepage', url: '/', title: home.metaTitle, description: home.metaDescription, issues: [...titleIssues(home.metaTitle), ...descIssues(home.metaDescription, false)], open: () => nav.go('home') });

      // Pages (built-in ones, with any edits, plus new ones)
      const bySlug = new Map((seedPages as any[]).map((p) => [p.slug, p]));
      for (const p of pages.data ?? []) bySlug.set(p.slug, p);
      for (const p of bySlug.values()) {
        if (!p.published || p.noindex) continue;
        const issues = [...titleIssues(p.title), ...descIssues(p.description || '', true)];
        const h1 = (p.body_html.match(/<h1[\s>]/gi) ?? []).length;
        if (h1 === 0) issues.push({ level: 'error', text: 'No main heading (H1). Every page needs one for Google and screen readers.' });
        if (h1 > 1) issues.push({ level: 'warn', text: `${h1} main headings (H1). Use one, and H2/H3 for sections.` });
        const noAlt = (p.body_html.match(/<img(?![^>]*\balt="[^"]+")[^>]*>/gi) ?? []).length;
        if (noAlt) issues.push({ level: 'error', text: `${noAlt} image${noAlt > 1 ? 's have' : ' has'} no description (alt text).` });
        const w = wordsIn(textOf(p.body_html));
        if (w < 120) issues.push({ level: 'warn', text: `Only ${w} words. Pages with very little text rarely rank.` });
        out.push({ kind: 'Page', name: p.title.split(' — ')[0], url: `/${p.slug}`, title: p.title, description: p.description || '', issues, open: () => nav.go('pages', { editId: p.slug }) });
      }

      // Posts
      for (const p of posts.data ?? []) {
        if (p.status !== 'published') continue;
        const title = `${p.seo_title || p.title} — Lord Bismark`;
        const desc = p.seo_description || p.excerpt || '';
        const issues = [...titleIssues(title), ...descIssues(desc, true)];
        const noAlt = (p.content.match(/!\[\s*\]\(/g) ?? []).length + (p.content.match(/<img(?![^>]*\balt="[^"]+")[^>]*>/gi) ?? []).length;
        if (noAlt) issues.push({ level: 'error', text: `${noAlt} image${noAlt > 1 ? 's have' : ' has'} no description (alt text).` });
        if (/^#\s/m.test(p.content)) issues.push({ level: 'warn', text: 'The post uses a big "#" heading. The title is already the main heading: use "##" for sections.' });
        const w = wordsIn(textOf(p.content));
        if (w < 300) issues.push({ level: 'warn', text: `Only ${w} words. Posts of 300+ words tend to rank better.` });
        if (!p.cover_url) issues.push({ level: 'ok', text: 'No cover image: a branded share image is made automatically.' });
        out.push({ kind: 'Post', name: p.title, url: `/blog/${p.slug}`, title, description: desc, issues, open: () => nav.go('posts', { editId: p.id }) });
      }

      // Albums
      for (const a of albums.data ?? []) {
        if (!a.published) continue;
        const missing = (a.photos ?? []).filter((x: any) => !x.alt?.trim()).length;
        const issues = [...descIssues(a.description || '', false)];
        if (missing) issues.push({ level: 'warn', text: `${missing} photo${missing > 1 ? 's have' : ' has'} no description, so Google Images can't understand ${missing > 1 ? 'them' : 'it'}.` });
        out.push({ kind: 'Album', name: a.title, url: `/photography/${a.slug}`, title: `${a.title} — Photography`, description: a.description || '', issues, open: () => nav.go('photography') });
      }

      // Duplicates
      const dupe = (key: 'title' | 'description', label: string) => {
        const seen = new Map<string, Row[]>();
        for (const r of out) { const k = r[key].trim().toLowerCase(); if (k && r.kind !== 'Site') seen.set(k, [...(seen.get(k) ?? []), r]); }
        for (const group of seen.values()) if (group.length > 1) for (const r of group) r.issues.push({ level: 'error', text: `Same ${label} as ${group.filter((g) => g !== r).map((g) => g.url).join(', ')}. Each page needs its own.` });
      };
      dupe('title', 'title'); dupe('description', 'description');
      setRows(out);
    });
  }, []);

  if (!rows) return <p class="adm-muted">Checking every page…</p>;
  const problems = rows.filter((r) => r.issues.some((i) => i.level !== 'ok'));
  const errors = rows.reduce((n, r) => n + r.issues.filter((i) => i.level === 'error').length, 0);
  const warns = rows.reduce((n, r) => n + r.issues.filter((i) => i.level === 'warn').length, 0);
  // Average of per-page scores: a problem costs 25 points, a suggestion 8.
  const score = Math.round(rows.reduce((n, r) => n + Math.max(0, 100 - r.issues.filter((i) => i.level === 'error').length * 25 - r.issues.filter((i) => i.level === 'warn').length * 8), 0) / Math.max(rows.length, 1));
  const shown = filter === 'problems' ? problems : rows;

  return (
    <>
      <div class="adm-tiles">
        <div class="adm-tile"><span class="adm-tile-n">{score}</span><span class="adm-tile-l">SEO score (out of 100)</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{errors}</span><span class="adm-tile-l">Problems to fix</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{warns}</span><span class="adm-tile-l">Suggestions</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{rows.length - problems.length}/{rows.length}</span><span class="adm-tile-l">Pages with no issues</span></div>
      </div>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          <button aria-pressed={filter === 'problems'} onClick={() => setFilter('problems')}>Needs attention ({problems.length})</button>
          <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Everything ({rows.length})</button>
        </div>
        <span class="adm-muted adm-small">Tip: <a class="adm-link" href="https://search.google.com/search-console" target="_blank" rel="noopener">Google Search Console ↗</a> shows how you actually rank.</span>
      </div>
      {shown.length === 0 ? <div class="adm-card adm-empty"><p>Everything looks good. 🎉</p></div> : (
        <ul class="adm-cards">
          {shown.map((r) => (
            <li class="adm-card">
              <div class="adm-card-head">
                <span><strong class="adm-title">{r.name}</strong><span class="adm-muted adm-small">{r.kind} · {r.url}</span></span>
                <span class="adm-actions">
                  {r.kind !== 'Site' && <a class="adm-btn sm" href={siteUrl(r.url)} target="_blank" rel="noopener">View</a>}
                  <button class="adm-btn sm primary" onClick={r.open}>Fix</button>
                </span>
              </div>
              <div class="adm-serp adm-serp-sm">
                <span class="adm-serp-url">lordbismark.me{r.url === '/' ? '' : r.url.replace(/\//g, ' › ')}</span>
                <span class="adm-serp-title">{r.title.length > 60 ? r.title.slice(0, 57) + '…' : r.title || '(no title)'}</span>
                <span class="adm-serp-desc">{(r.description.length > 160 ? r.description.slice(0, 157) + '…' : r.description) || <em>Text from the page is shown instead.</em>}</span>
              </div>
              {r.issues.length > 0 && (
                <ul class="adm-issues">
                  {r.issues.map((i) => <li class={i.level}><span aria-hidden="true">{i.level === 'error' ? '✕' : i.level === 'warn' ? '!' : 'i'}</span>{i.text}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
