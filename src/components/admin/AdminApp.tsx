import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { Session } from '@supabase/supabase-js';
import { db } from './db';
import { Login, SetPassword, MfaChallenge } from './Auth';
import { Overview } from './Overview';
import { publish } from './publish';
import { Bell } from './Bell';
import { siteUrl, sectionPath, sectionFromUrl, dashboardBase } from './hosts';
import { rejectOtherGitHub } from './github';
import { confirmLeave } from './unsaved';
import { useIdleSignOut } from './idle';
import { logSignIn } from './security';
import type { PaletteAction } from './CommandPalette';
import { birthdayDefaults, BIRTHDAY_URL } from '../../content/birthday';
import './admin.css';

/** Load a dashboard section's code only when it's first opened (keeps the dashboard fast). */
function lazy<P>(load: () => Promise<ComponentType<P>>) {
  let cached: ComponentType<P> | null = null;
  return function Lazy(props: P) {
    const [C, setC] = useState<ComponentType<P> | null>(() => cached);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (!C) load().then((c) => { cached = c; setC(() => c); }).catch(() => setFailed(true));
    }, []);
    if (failed) return <p class="adm-msg error">This section couldn't load. Check your connection and reload the page.</p>;
    return C ? <C {...(props as any)} /> : <p class="adm-muted">Loading…</p>;
  };
}

const Pages = lazy<{ editId?: string }>(() => import('./Pages').then((m) => m.Pages));
const Seo = lazy<{ nav: Nav }>(() => import('./Seo').then((m) => m.Seo));
const SharePreviews = lazy<Record<string, never>>(() => import('./SharePreviews').then((m) => m.SharePreviews));
const Posts = lazy<{ nav: Nav; editId?: string }>(() => import('./Posts').then((m) => m.Posts));
const Projects = lazy(() => import('./Projects').then((m) => m.Projects));
const Guest = lazy<{ nav: Nav }>(() => import('./Guest').then((m) => m.Guest));
const Messages = lazy<{ nav: Nav; focusId?: string }>(() => import('./Messages').then((m) => m.Messages));
const Account = lazy<{ email: string }>(() => import('./Account').then((m) => m.Account));
const Media = lazy(() => import('./Media').then((m) => m.Media));
const Analytics = lazy(() => import('./Insights').then((m) => m.Analytics));
const Subscribers = lazy(() => import('./Insights').then((m) => m.Subscribers));
const Redirects = lazy(() => import('./Insights').then((m) => m.Redirects));
const Comments = lazy<{ nav: Nav }>(() => import('./Comments').then((m) => m.Comments));
const Photography = lazy(() => import('./Photography').then((m) => m.Photography));
const MxpassStats = lazy<{ nav: Nav }>(() => import('./Mxpass').then((m) => m.MxpassStats));
const BirthdayWishes = lazy<{ nav: Nav }>(() => import('./BirthdayWishes').then((m) => m.BirthdayWishes));
type SettingsProps = { settingsKey: string; schemaName: string; intro?: string; viewHref?: string; fallback?: Record<string, any> };
const Settings = lazy<SettingsProps>(() => import('./SettingsSection').then((m) => m.SettingsSection));

export type Section = 'overview' | 'analytics' | 'home' | 'pages' | 'posts' | 'photography' | 'projects' | 'cv' | 'til' | 'links' | 'tools' | 'comments' | 'site' | 'theme' | 'seo' | 'share' | 'media' | 'redirects' | 'guest' | 'messages' | 'subscribers' | 'emails' | 'birthday' | 'mxpass' | 'account';
/** editId opens one item: a post id, a page slug, or a message id. */
export interface Nav { go: (s: Section, opts?: { editPostId?: string; editId?: string }) => void; refreshCounts: () => void }

const SECTIONS: { id: Section; label: string; group?: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'home', label: 'Homepage', group: 'Content' },
  { id: 'pages', label: 'Pages', group: 'Content' },
  { id: 'posts', label: 'Blog', group: 'Content' },
  { id: 'photography', label: 'Photography', group: 'Content' },
  { id: 'projects', label: 'Projects', group: 'Content' },
  { id: 'cv', label: 'CV', group: 'Content' },
  { id: 'til', label: 'Learning log', group: 'Content' },
  { id: 'links', label: 'Links', group: 'Content' },
  { id: 'tools', label: 'Tools', group: 'Content' },
  { id: 'site', label: 'Site & navigation', group: 'Site' },
  { id: 'theme', label: 'Colours', group: 'Site' },
  { id: 'seo', label: 'SEO checker', group: 'Site' },
  { id: 'share', label: 'Share previews', group: 'Site' },
  { id: 'media', label: 'Media library', group: 'Site' },
  { id: 'redirects', label: 'Redirects', group: 'Site' },
  { id: 'guest', label: 'Guest posts', group: 'Inbox' },
  { id: 'messages', label: 'Messages', group: 'Inbox' },
  { id: 'comments', label: 'Comments', group: 'Inbox' },
  { id: 'subscribers', label: 'Subscribers', group: 'Inbox' },
  { id: 'emails', label: 'Auto-replies', group: 'Inbox' },
  { id: 'birthday', label: 'Birthday site', group: 'Other sites' },
  { id: 'mxpass', label: 'MXPass app', group: 'Other sites' },
  { id: 'account', label: 'Account', group: 'You' },
];

export default function AdminApp({ initial = 'overview' }: { initial?: Section }) {
  const supabase = db();
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<'loading' | 'out' | 'denied' | 'in' | 'recovery' | 'mfa'>('loading');
  const [section, setSection] = useState<Section>(() => (sectionFromUrl() as Section | null) ?? initial);
  const [editPostId, setEditPostId] = useState<string | undefined>();
  const [counts, setCounts] = useState({ pending: 0, unread: 0, comments: 0 });
  const [wishes, setWishes] = useState(0);
  const [mmLeads, setMmLeads] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [palette, setPalette] = useState<preact.ComponentType<any> | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loginKey, setLoginKey] = useState(0); // remount the sign-in screen to show a new notice

  async function checkAdmin(s: Session | null) {
    setSession(s);
    if (!s || !supabase) { setStatus('out'); return; }
    if (await rejectOtherGitHub(s.user)) { setLoginKey((k) => k + 1); setStatus('out'); return; }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      // Signed in with your own GitHub account and the shortcut is on? GitHub counts as the second step.
      const viaGitHub = aal.currentAuthenticationMethods?.some((m) => (typeof m === 'string' ? m : m.method) === 'oauth');
      const allowed = viaGitHub && (await supabase.rpc('is_admin')).data === true;
      if (!allowed) { setStatus('mfa'); return; }
    }
    const { data } = await supabase.from('admins').select('user_id').eq('user_id', s.user.id).maybeSingle();
    setStatus(data ? 'in' : 'denied');
  }

  async function refreshCounts() {
    if (!supabase) return;
    const [g, m, c] = await Promise.all([
      supabase.from('guest_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('messages').select('id', { count: 'exact', head: true }).eq('is_read', false),
      supabase.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);
    setCounts({ pending: g.count ?? 0, unread: m.count ?? 0, comments: c.count ?? 0 });
    // New quote requests on the Markmix Digital website (shown on the switch). Fine if Markmix isn't set up.
    const mm = await supabase.from('mm_leads').select('id', { count: 'exact', head: true }).eq('status', 'new');
    setMmLeads(mm.error ? 0 : mm.count ?? 0);
    // Birthday wishes waiting for approval. Fine if the table isn't set up yet.
    const bw = await supabase.from('birthday_wishes').select('id', { count: 'exact', head: true }).eq('status', 'pending');
    setWishes(bw.error ? 0 : bw.count ?? 0);
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => checkAdmin(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') { setSession(s); setStatus('recovery'); return; }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'MFA_CHALLENGE_VERIFIED') checkAdmin(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (status === 'in') refreshCounts(); }, [status, section]);

  // Keep notification counts fresh while the dashboard is open and visible.
  useEffect(() => {
    if (status !== 'in') return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') refreshCounts(); }, 60_000);
    const onShow = () => { if (document.visibilityState === 'visible') refreshCounts(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
  }, [status]);

  // Log each new sign-in (the server emails you about new devices).
  useEffect(() => { if (status === 'in' && session) logSignIn(session.access_token); }, [status]);

  // Came from the Markmix dashboard (/md) and had to sign in first? Go back there.
  useEffect(() => {
    if (status !== 'in') return;
    let back: string | null = null;
    try { back = sessionStorage.getItem('after-sign-in'); sessionStorage.removeItem('after-sign-in'); } catch { /* ignore */ }
    if (back && back.startsWith(`${dashboardBase()}/md`)) location.replace(back);
  }, [status]);

  const total = counts.pending + counts.unread + counts.comments;
  useEffect(() => { document.title = `${total ? `(${total}) ` : ''}${SECTIONS.find((s) => s.id === section)?.label ?? 'Dashboard'} — lordbismark.me`; }, [total, section]);

  const nav: Nav = {
    go: (s, opts) => {
      if (!confirmLeave()) return;
      setEditPostId(opts?.editPostId ?? opts?.editId); setSection(s);
      const url = sectionPath(s);
      if (location.pathname !== url || location.hash) history[location.pathname === url ? 'replaceState' : 'pushState']({ section: s }, '', url);
      setMenuOpen(false); window.scrollTo(0, 0);
    },
    refreshCounts,
  };

  // Once signed in, show the section's own address (e.g. /overview instead of / or #overview).
  useEffect(() => {
    if (status !== 'in') return;
    const url = sectionPath(section);
    if (location.pathname !== url || /^#[a-z_]*$/.test(location.hash)) history.replaceState({ section }, '', url + location.search);
  }, [status]);

  // Browser back / forward buttons move between sections.
  useEffect(() => {
    const onPop = () => {
      const s = sectionFromUrl() as Section | null;
      if (!s || s === section) return;
      if (!confirmLeave()) { history.pushState({ section }, '', sectionPath(section)); return; }
      setEditPostId(undefined); setSection(s); setMenuOpen(false);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [section]);

  async function openPalette() {
    if (!palette) { const m = await import('./CommandPalette'); setPalette(() => m.default); }
    setPaletteOpen(true);
  }

  // Keyboard shortcuts
  useEffect(() => {
    if (status !== 'in') return;
    let gPressed = 0;
    const GO: Record<string, Section> = { o: 'overview', a: 'analytics', h: 'home', p: 'pages', b: 'posts', f: 'photography', m: 'messages', c: 'comments', s: 'site', e: 'seo', u: 'account' };
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); paletteOpen ? setPaletteOpen(false) : openPalette(); return; }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.adm-body [data-save]')].find((b) => b.offsetParent && !b.disabled);
        btn?.click();
        return;
      }
      if (e.key === 'Escape') { setHelpOpen(false); setMenuOpen(false); return; }
      if (typing || mod || e.altKey) return;
      if (e.key === '?') { e.preventDefault(); setHelpOpen((v) => !v); return; }
      if (e.key === '/') { e.preventDefault(); openPalette(); return; }
      if (e.key === 'g') { gPressed = Date.now(); return; }
      if (Date.now() - gPressed < 1200 && GO[e.key]) { e.preventDefault(); gPressed = 0; nav.go(GO[e.key]); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [status, paletteOpen, palette]);


  if (!supabase) return <NotConfigured />;
  if (status === 'loading') return <div class="adm-center"><p class="adm-muted">Loading…</p></div>;
  if (status === 'recovery') return <SetPassword onDone={() => checkAdmin(session)} />;
  if (status === 'out') return <Login key={loginKey} />;
  if (status === 'mfa') return <MfaChallenge email={session?.user.email} onDone={() => supabase.auth.getSession().then(({ data }) => checkAdmin(data.session))} />;
  if (status === 'denied') {
    return (
      <div class="adm-center">
        <div class="adm-card adm-narrow">
          <h1>No access</h1>
          <p class="adm-muted">You're signed in as <strong>{session?.user.email}</strong>, but this account isn't an admin. Add it to the <code>admins</code> table (see SETUP.md).</p>
          <button class="adm-btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </div>
    );
  }

  const badge = (id: Section) => (id === 'guest' ? counts.pending : id === 'messages' ? counts.unread : id === 'comments' ? counts.comments : id === 'birthday' ? wishes : 0);
  const Palette = palette;
  const actions: PaletteAction[] = [
    { label: 'Write a new post', run: () => nav.go('posts', { editId: 'new' }) },
    { label: 'Publish now (refresh the live site)', run: () => publish() },
    { label: 'Switch to the Markmix Digital dashboard', hint: '/md', run: () => { location.href = `${dashboardBase()}/md`; } },
    { label: 'Open the birthday website', hint: 'opens a new tab', run: () => window.open(BIRTHDAY_URL, '_blank', 'noopener') },
    { label: 'View the live site', hint: 'opens a new tab', run: () => window.open(siteUrl('/'), '_blank', 'noopener') },
    { label: 'Switch light / dark mode', run: toggleTheme },
    { label: 'Keyboard shortcuts', hint: '?', run: () => setHelpOpen(true) },
    { label: 'Sign out', run: () => supabase.auth.signOut() },
  ];

  return (
    <div class="adm" data-menu={menuOpen ? 'open' : 'closed'}>
      <IdleGuard minutes={Number(session?.user.user_metadata?.idle_minutes ?? 60)} />
      {menuOpen && <div class="adm-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <aside class="adm-side" aria-label="Dashboard">
        <div class="adm-switch" role="group" aria-label="Which website">
          <span aria-current="page">lordbismark.me</span>
          <a href={`${dashboardBase()}/md`}>Markmix Digital{mmLeads > 0 && <span class="adm-badge" aria-label={`${mmLeads} new quote requests`}>{mmLeads}</span>}</a>
        </div>
        <a class="adm-brand" href={siteUrl("/")}><span class="brand-mark" aria-hidden="true">L</span> Lord <em>Bismark</em></a>
        <nav>
          <ul>
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                {s.group && s.group !== SECTIONS[i - 1]?.group && <span class="adm-nav-group">{s.group}</span>}
                <button class={section === s.id ? 'active' : ''} aria-current={section === s.id ? 'page' : undefined} onClick={() => nav.go(s.id)}>
                  {s.label}
                  {badge(s.id) > 0 && <span class="adm-badge" aria-label={`${badge(s.id)} new`}>{badge(s.id)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div class="adm-side-foot">
          <span class="adm-muted adm-small" title={session?.user.email}>{session?.user.email}</span>
          <a class="adm-link" href={siteUrl("/")} target="_blank" rel="noopener">View site ↗</a>
          <button class="adm-link" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </aside>
      <div class="adm-main">
        <header class="adm-top">
          <button class="adm-menu" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>☰</button>
          <h1>{SECTIONS.find((s) => s.id === section)?.label}</h1>
          <button class="adm-search-btn" onClick={openPalette} aria-label="Search and commands (Ctrl+K)">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span>Search</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <PublishButton />
          <Bell counts={counts} nav={nav} />
          <button class="icon-btn" data-theme-toggle aria-label="Toggle light/dark mode" onClick={toggleTheme}>◐</button>
        </header>
        <div class="adm-body">
          {section === 'overview' && <Overview nav={nav} />}
          {section === 'home' && <Settings key="home" settingsKey="home" schemaName="homeSchema" viewHref="/" intro="Everything on the homepage. Open a section to edit it." />}
          {section === 'seo' && <Seo nav={nav} />}
          {section === 'share' && <SharePreviews />}
          {section === 'pages' && <SubTabs tabs={[['Pages', <Pages editId={editPostId} />], ['404 page', <Settings key="nf" settingsKey="notfound" schemaName="notFoundSchema" viewHref="/this-page-does-not-exist" intro="What visitors see at an address that doesn't exist." />]]} />}
          {section === 'analytics' && <Analytics />}
          {section === 'photography' && <Photography />}
          {section === 'comments' && <Comments nav={nav} />}
          {section === 'redirects' && <Redirects />}
          {section === 'subscribers' && <Subscribers />}
          {section === 'emails' && <Settings key="emails" settingsKey="emails" schemaName="emailsSchema" intro="Automatic emails to people who use your forms, your signature, and the newsletter signup text." />}
          {section === 'posts' && <SubTabs tabs={[['Posts', <Posts nav={nav} editId={editPostId} />], ['Blog page text', <Settings key="blog" settingsKey="blog" schemaName="blogSchema" viewHref="/blog" intro="The heading and intro on /blog." />]]} />}
          {section === 'projects' && <SubTabs tabs={[['Projects', <Projects />], ['Projects page text', <Settings key="pp" settingsKey="projects_page" schemaName="projectsPageSchema" viewHref="/projects" intro="The heading on /projects." />]]} />}
          {section === 'cv' && <Settings key="cv" settingsKey="cv" schemaName="cvSchema" viewHref="/cv" intro="Your three CVs (general, academic, work): choose which to show, then edit each one. Each PDF is made from the same text, so it's always up to date." />}
          {section === 'til' && <Settings key="til" settingsKey="til" schemaName="tilSchema" viewHref="/til" intro="Short notes on what you're learning. Quick to add from your phone." />}
          {section === 'links' && <Settings key="links" settingsKey="links" schemaName="linksSchema" viewHref="/links" intro="Your link-in-bio page at lordbismark.me/links: put this address in your social media bios. Button clicks show in Analytics as /links/click/…" />}
          {section === 'tools' && <Settings key="tools" settingsKey="tools" schemaName="toolsSchema" viewHref="/tools" intro="The tools page heading and the list of tools." />}
          {section === 'site' && <Settings key="site" settingsKey="site" schemaName="siteSchema" intro="Logo, profile picture, menu, footer, social links and SEO for every page." />}
          {section === 'theme' && <Settings key="theme" settingsKey="theme" schemaName="themeSchema" viewHref="/" intro="Override the site colours. Leave a colour blank to keep the original. Keep text readable against the background." />}
          {section === 'media' && <Media />}
          {section === 'guest' && <Guest nav={nav} />}
          {section === 'messages' && <Messages nav={nav} focusId={editPostId} />}
          {section === 'mxpass' && <MxpassStats nav={nav} />}
          {section === 'birthday' && <SubTabs tabs={[
            ['Wishes', <BirthdayWishes nav={nav} />],
            ['Page, photos & song', <Settings key="birthday" settingsKey="birthday" schemaName="birthdaySchema" fallback={birthdayDefaults} viewHref={BIRTHDAY_URL} intro="Everything on your birthday website. Changes are live as soon as you save." />],
          ]} />}
          {section === 'account' && <Account email={session?.user.email ?? ''} />}
        </div>
      </div>
      {paletteOpen && Palette && <Palette sections={SECTIONS} actions={actions} nav={nav} onClose={() => setPaletteOpen(false)} />}
      {helpOpen && <ShortcutsHelp onClose={() => setHelpOpen(false)} />}
    </div>
  );
}

function IdleGuard({ minutes }: { minutes: number }) {
  const { left, stay } = useIdleSignOut(minutes);
  if (left === null) return null;
  return (
    <div class="adm-overlay">
      <div class="adm-card adm-narrow" role="alertdialog" aria-modal="true" aria-labelledby="idle-h">
        <h2 id="idle-h">Still there?</h2>
        <p class="adm-muted">You'll be signed out in <strong>{left}</strong> second{left === 1 ? '' : 's'} because the dashboard hasn't been used for a while. Unsaved edits stay on this device.</p>
        <button class="adm-btn primary" onClick={stay} autoFocus>Stay signed in</button>
      </div>
    </div>
  );
}

function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
  const rows: [string, string][] = [
    [`${mod} K  or  /`, 'Search everything / run a command'],
    [`${mod} S`, 'Save what you are editing'],
    ['?', 'Show this list'],
    ['Esc', 'Close a popup or the menu'],
    ['g then o', 'Overview'], ['g then a', 'Analytics'], ['g then h', 'Homepage'], ['g then p', 'Pages'], ['g then b', 'Blog'],
    ['g then f', 'Photography'], ['g then m', 'Messages'], ['g then c', 'Comments'], ['g then s', 'Site & navigation'], ['g then e', 'SEO checker'], ['g then u', 'Account'],
  ];
  return (
    <div class="adm-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="adm-card adm-narrow" role="dialog" aria-modal="true" aria-labelledby="keys-h">
        <h2 id="keys-h">Keyboard shortcuts</h2>
        <table class="adm-keys"><tbody>{rows.map(([k, v]) => <tr><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody></table>
        <button class="adm-btn" onClick={onClose} autoFocus>Close</button>
      </div>
    </div>
  );
}

function SubTabs({ tabs }: { tabs: [string, preact.JSX.Element][] }) {
  const [i, setI] = useState(0);
  return (
    <>
      <div class="adm-subtabs" role="tablist">
        {tabs.map(([label], idx) => <button role="tab" aria-selected={i === idx} onClick={() => setI(idx)}>{label}</button>)}
      </div>
      {tabs[i][1]}
    </>
  );
}

function PublishButton() {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [title, setTitle] = useState('Refresh every page on the live site now');
  return (
    <button class="adm-btn" disabled={state === 'busy'} title={title} onClick={async () => {
      setState('busy');
      const m = await publish();
      setTitle(m); setState('done');
      setTimeout(() => setState('idle'), 2500);
    }}>{state === 'busy' ? 'Publishing…' : state === 'done' ? 'Published ✓' : <>Publish<span class="adm-hide-sm">&nbsp;now</span></>}</button>
  );
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('theme', next); } catch { /* ignore */ }
}

function NotConfigured() {
  return (
    <div class="adm-center">
      <div class="adm-card adm-narrow">
        <h1>Connect the database</h1>
        <p class="adm-muted">The dashboard needs Supabase. Add <code>PUBLIC_SUPABASE_URL</code> and <code>PUBLIC_SUPABASE_ANON_KEY</code> to your environment variables, then redeploy. Step-by-step instructions are in <code>SETUP.md</code> in the repo.</p>
        <a class="adm-btn" href={siteUrl("/")}>Back to site</a>
      </div>
    </div>
  );
}
