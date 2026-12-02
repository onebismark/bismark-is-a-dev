import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { Session } from '@supabase/supabase-js';
import { db } from './db';
import { Login, SetPassword, MfaChallenge } from './Auth';
import { Overview } from './Overview';
import { publish } from './publish';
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

const Pages = lazy(() => import('./Pages').then((m) => m.Pages));
const Posts = lazy<{ nav: Nav; editId?: string }>(() => import('./Posts').then((m) => m.Posts));
const Projects = lazy(() => import('./Projects').then((m) => m.Projects));
const Guest = lazy<{ nav: Nav }>(() => import('./Guest').then((m) => m.Guest));
const Messages = lazy<{ nav: Nav }>(() => import('./Messages').then((m) => m.Messages));
const Account = lazy<{ email: string }>(() => import('./Account').then((m) => m.Account));
const Media = lazy(() => import('./Media').then((m) => m.Media));
const Analytics = lazy(() => import('./Insights').then((m) => m.Analytics));
const Subscribers = lazy(() => import('./Insights').then((m) => m.Subscribers));
const Redirects = lazy(() => import('./Insights').then((m) => m.Redirects));
const Comments = lazy<{ nav: Nav }>(() => import('./Comments').then((m) => m.Comments));
const Photography = lazy(() => import('./Photography').then((m) => m.Photography));
type SettingsProps = { settingsKey: string; schemaName: string; intro?: string; viewHref?: string };
const Settings = lazy<SettingsProps>(() => import('./SettingsSection').then((m) => m.SettingsSection));

export type Section = 'overview' | 'analytics' | 'home' | 'pages' | 'posts' | 'photography' | 'projects' | 'tools' | 'comments' | 'site' | 'theme' | 'media' | 'redirects' | 'guest' | 'messages' | 'subscribers' | 'emails' | 'account';
export interface Nav { go: (s: Section, opts?: { editPostId?: string }) => void; refreshCounts: () => void }

const SECTIONS: { id: Section; label: string; group?: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'home', label: 'Homepage', group: 'Content' },
  { id: 'pages', label: 'Pages', group: 'Content' },
  { id: 'posts', label: 'Blog', group: 'Content' },
  { id: 'photography', label: 'Photography', group: 'Content' },
  { id: 'projects', label: 'Projects', group: 'Content' },
  { id: 'tools', label: 'Tools', group: 'Content' },
  { id: 'site', label: 'Site & navigation', group: 'Site' },
  { id: 'theme', label: 'Colours', group: 'Site' },
  { id: 'media', label: 'Media library', group: 'Site' },
  { id: 'redirects', label: 'Redirects', group: 'Site' },
  { id: 'guest', label: 'Guest posts', group: 'Inbox' },
  { id: 'messages', label: 'Messages', group: 'Inbox' },
  { id: 'comments', label: 'Comments', group: 'Inbox' },
  { id: 'subscribers', label: 'Subscribers', group: 'Inbox' },
  { id: 'emails', label: 'Auto-replies', group: 'Inbox' },
  { id: 'account', label: 'Account', group: 'You' },
];

export default function AdminApp({ initial = 'overview' }: { initial?: Section }) {
  const supabase = db();
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<'loading' | 'out' | 'denied' | 'in' | 'recovery' | 'mfa'>('loading');
  const [section, setSection] = useState<Section>(() => {
    const h = location.hash.slice(1) as Section;
    return SECTIONS.some((s) => s.id === h) ? h : initial;
  });
  const [editPostId, setEditPostId] = useState<string | undefined>();
  const [counts, setCounts] = useState({ pending: 0, unread: 0, comments: 0 });
  const [menuOpen, setMenuOpen] = useState(false);

  async function checkAdmin(s: Session | null) {
    setSession(s);
    if (!s || !supabase) { setStatus('out'); return; }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') { setStatus('mfa'); return; }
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

  const nav: Nav = {
    go: (s, opts) => { setEditPostId(opts?.editPostId); setSection(s); history.replaceState(null, '', `#${s}`); setMenuOpen(false); window.scrollTo(0, 0); },
    refreshCounts,
  };

  if (!supabase) return <NotConfigured />;
  if (status === 'loading') return <div class="adm-center"><p class="adm-muted">Loading…</p></div>;
  if (status === 'recovery') return <SetPassword onDone={() => checkAdmin(session)} />;
  if (status === 'out') return <Login />;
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

  const badge = (id: Section) => (id === 'guest' ? counts.pending : id === 'messages' ? counts.unread : id === 'comments' ? counts.comments : 0);

  return (
    <div class="adm" data-menu={menuOpen ? 'open' : 'closed'}>
      <aside class="adm-side" aria-label="Dashboard">
        <a class="adm-brand" href="/"><span class="brand-mark" aria-hidden="true">⬡</span> Markmix <em>CMS</em></a>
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
          <a class="adm-link" href="/" target="_blank" rel="noopener">View site ↗</a>
          <button class="adm-link" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </aside>
      <div class="adm-main">
        <header class="adm-top">
          <button class="adm-menu" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>☰</button>
          <h1>{SECTIONS.find((s) => s.id === section)?.label}</h1>
          <PublishButton />
          <button class="icon-btn" data-theme-toggle aria-label="Toggle light/dark mode" onClick={toggleTheme}>◐</button>
        </header>
        <div class="adm-body">
          {section === 'overview' && <Overview nav={nav} />}
          {section === 'home' && <Settings key="home" settingsKey="home" schemaName="homeSchema" viewHref="/" intro="Everything on the homepage. Open a section to edit it." />}
          {section === 'pages' && <SubTabs tabs={[['Pages', <Pages />], ['404 page', <Settings key="nf" settingsKey="notfound" schemaName="notFoundSchema" viewHref="/this-page-does-not-exist" intro="What visitors see at an address that doesn't exist." />]]} />}
          {section === 'analytics' && <Analytics />}
          {section === 'photography' && <Photography />}
          {section === 'comments' && <Comments nav={nav} />}
          {section === 'redirects' && <Redirects />}
          {section === 'subscribers' && <Subscribers />}
          {section === 'emails' && <Settings key="emails" settingsKey="emails" schemaName="emailsSchema" intro="Automatic emails to people who use your forms, your signature, and the newsletter signup text." />}
          {section === 'posts' && <SubTabs tabs={[['Posts', <Posts nav={nav} editId={editPostId} />], ['Blog page text', <Settings key="blog" settingsKey="blog" schemaName="blogSchema" viewHref="/blog" intro="The heading and intro on /blog." />]]} />}
          {section === 'projects' && <SubTabs tabs={[['Projects', <Projects />], ['Projects page text', <Settings key="pp" settingsKey="projects_page" schemaName="projectsPageSchema" viewHref="/projects" intro="The heading on /projects." />]]} />}
          {section === 'tools' && <Settings key="tools" settingsKey="tools" schemaName="toolsSchema" viewHref="/tools" intro="The tools page heading and the list of tools." />}
          {section === 'site' && <Settings key="site" settingsKey="site" schemaName="siteSchema" intro="Logo, profile picture, menu, footer, social links and SEO for every page." />}
          {section === 'theme' && <Settings key="theme" settingsKey="theme" schemaName="themeSchema" viewHref="/" intro="Override the site colours. Leave a colour blank to keep the original. Keep text readable against the background." />}
          {section === 'media' && <Media />}
          {section === 'guest' && <Guest nav={nav} />}
          {section === 'messages' && <Messages nav={nav} />}
          {section === 'account' && <Account email={session?.user.email ?? ''} />}
        </div>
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
    }}>{state === 'busy' ? 'Publishing…' : state === 'done' ? 'Published ✓' : 'Publish now'}</button>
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
        <a class="adm-btn" href="/">Back to site</a>
      </div>
    </div>
  );
}
