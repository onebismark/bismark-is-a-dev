import { useEffect, useState } from 'preact/hooks';
import type { Session } from '@supabase/supabase-js';
import { db } from './db';
import { Login, SetPassword } from './Auth';
import { Overview } from './Overview';
import { Posts } from './Posts';
import { Projects } from './Projects';
import { Guest } from './Guest';
import { Messages } from './Messages';
import { Account } from './Account';
import './admin.css';

export type Section = 'overview' | 'posts' | 'projects' | 'guest' | 'messages' | 'account';
export interface Nav { go: (s: Section, opts?: { editPostId?: string }) => void; refreshCounts: () => void }

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'posts', label: 'Blog posts' },
  { id: 'projects', label: 'Projects' },
  { id: 'guest', label: 'Guest posts' },
  { id: 'messages', label: 'Messages' },
  { id: 'account', label: 'Account' },
];

export default function AdminApp({ initial = 'overview' }: { initial?: Section }) {
  const supabase = db();
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<'loading' | 'out' | 'denied' | 'in' | 'recovery'>('loading');
  const [section, setSection] = useState<Section>(() => {
    const h = location.hash.slice(1) as Section;
    return SECTIONS.some((s) => s.id === h) ? h : initial;
  });
  const [editPostId, setEditPostId] = useState<string | undefined>();
  const [counts, setCounts] = useState({ pending: 0, unread: 0 });
  const [menuOpen, setMenuOpen] = useState(false);

  async function checkAdmin(s: Session | null) {
    setSession(s);
    if (!s || !supabase) { setStatus('out'); return; }
    const { data } = await supabase.from('admins').select('user_id').eq('user_id', s.user.id).maybeSingle();
    setStatus(data ? 'in' : 'denied');
  }

  async function refreshCounts() {
    if (!supabase) return;
    const [g, m] = await Promise.all([
      supabase.from('guest_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('messages').select('id', { count: 'exact', head: true }).eq('is_read', false),
    ]);
    setCounts({ pending: g.count ?? 0, unread: m.count ?? 0 });
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => checkAdmin(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') { setSession(s); setStatus('recovery'); return; }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') checkAdmin(s);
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

  const badge = (id: Section) => (id === 'guest' ? counts.pending : id === 'messages' ? counts.unread : 0);

  return (
    <div class="adm" data-menu={menuOpen ? 'open' : 'closed'}>
      <aside class="adm-side" aria-label="Dashboard">
        <a class="adm-brand" href="/"><span class="brand-mark" aria-hidden="true">⬡</span> Markmix <em>CMS</em></a>
        <nav>
          <ul>
            {SECTIONS.map((s) => (
              <li key={s.id}>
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
          <button class="icon-btn" data-theme-toggle aria-label="Toggle light/dark mode" onClick={toggleTheme}>◐</button>
        </header>
        <div class="adm-body">
          {section === 'overview' && <Overview nav={nav} />}
          {section === 'posts' && <Posts nav={nav} editId={editPostId} />}
          {section === 'projects' && <Projects />}
          {section === 'guest' && <Guest nav={nav} />}
          {section === 'messages' && <Messages nav={nav} />}
          {section === 'account' && <Account email={session?.user.email ?? ''} />}
        </div>
      </div>
    </div>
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
