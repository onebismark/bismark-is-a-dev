import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import { siteUrl } from './hosts';

interface View { day: string; path: string; referrer: string; views: number }

export function Analytics() {
  const [range, setRange] = useState(30);
  const [rows, setRows] = useState<View[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(null);
    const since = new Date(Date.now() - (range - 1) * 864e5).toISOString().slice(0, 10);
    (async () => {
      const all: View[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db()!.from('page_views').select('day,path,referrer,views').gte('day', since).range(from, from + 999);
        if (error) { setError(friendlyError(error.message)); break; }
        all.push(...((data as View[]) ?? []));
        if (!data || data.length < 1000) break;
      }
      setRows(all);
    })();
  }, [range]);

  if (rows === null) return <p class="adm-muted">Loading…</p>;

  const days: { day: string; views: number }[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    days.push({ day: d, views: rows.filter((r) => r.day === d).reduce((s, r) => s + r.views, 0) });
  }
  const total = days.reduce((s, d) => s + d.views, 0);
  const max = Math.max(1, ...days.map((d) => d.views));
  const top = (key: 'path' | 'referrer') => {
    const m = new Map<string, number>();
    for (const r of rows) if (key === 'path' || r.referrer) m.set(r[key], (m.get(r[key]) ?? 0) + r.views);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10);
  };
  const today = days.at(-1)?.views ?? 0;
  const W = 720, H = 160, bw = W / days.length;

  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Range">
          {[7, 30, 90].map((n) => <button aria-pressed={range === n} onClick={() => setRange(n)}>{n} days</button>)}
        </div>
        <span class="adm-muted adm-small">Counted without cookies or IP addresses. Bots are ignored.</span>
      </div>
      {error && <p class="adm-msg error">{error}</p>}
      <div class="adm-tiles adm-tiles-3">
        <div class="adm-tile"><span class="adm-tile-n">{total.toLocaleString()}</span><span class="adm-tile-l">Page views ({range} days)</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{today.toLocaleString()}</span><span class="adm-tile-l">Today</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{Math.round(total / range).toLocaleString()}</span><span class="adm-tile-l">Daily average</span></div>
      </div>
      <section class="adm-card" style="margin-bottom:1rem">
        <h2>Views per day</h2>
        <svg class="adm-chart" viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label={`Page views per day over the last ${range} days, ${total} in total`}>
          {days.map((d, i) => {
            const h = (d.views / max) * H;
            return (
              <g>
                <rect x={i * bw + 1} y={H - h} width={Math.max(1, bw - 2)} height={Math.max(h, d.views ? 2 : 0)} rx="2" fill="var(--gold)"><title>{`${d.day}: ${d.views} views`}</title></rect>
              </g>
            );
          })}
          <line x1="0" y1={H + 0.5} x2={W} y2={H + 0.5} stroke="var(--border)" />
          <text x="0" y={H + 16} fill="var(--muted2)" font-size="11">{days[0]?.day.slice(5)}</text>
          <text x={W} y={H + 16} fill="var(--muted2)" font-size="11" text-anchor="end">{days.at(-1)?.day.slice(5)}</text>
        </svg>
      </section>
      <div class="adm-cols">
        <section class="adm-card"><h2>Top pages</h2><Bars items={top('path')} empty="No views yet." /></section>
        <section class="adm-card"><h2>Top referrers</h2><Bars items={top('referrer')} empty="No referrers yet. Visitors arrived directly or from links that hide the source." /></section>
      </div>
    </>
  );
}

export function Bars({ items, empty }: { items: [string, number][]; empty: string }) {
  if (!items.length) return <p class="adm-muted">{empty}</p>;
  const max = items[0][1];
  return (
    <ul class="adm-bars">
      {items.map(([k, v]) => (
        <li><span class="adm-bar" style={`width:${Math.max(4, (v / max) * 100)}%`} /><span class="adm-bar-k" title={k}>{k}</span><span class="adm-bar-v">{v.toLocaleString()}</span></li>
      ))}
    </ul>
  );
}

interface Sub { id: string; email: string; status: string; created_at: string; confirmed_at: string | null }

export function Subscribers() {
  const [list, setList] = useState<Sub[] | null>(null);
  const [filter, setFilter] = useState<'confirmed' | 'pending' | 'unsubscribed' | 'all'>('confirmed');
  const load = async () => {
    let q = db()!.from('subscribers').select('id,email,status,created_at,confirmed_at').order('created_at', { ascending: false });
    if (filter !== 'all') q = q.eq('status', filter);
    const { data } = await q;
    setList((data as Sub[]) ?? []);
  };
  useEffect(() => { setList(null); load(); }, [filter]);

  async function remove(s: Sub) {
    if (!confirm(`Remove ${s.email} completely?`)) return;
    await db()!.from('subscribers').delete().eq('id', s.id);
    load();
  }
  function exportCsv() {
    const rows = [['email', 'status', 'subscribed', 'confirmed'], ...(list ?? []).map((s) => [s.email, s.status, s.created_at, s.confirmed_at ?? ''])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `subscribers-${filter}.csv`;
    a.click();
  }

  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Filter">
          {(['confirmed', 'pending', 'unsubscribed', 'all'] as const).map((f) => <button aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        </div>
        <button class="adm-btn" disabled={!list?.length} onClick={exportCsv}>Export CSV</button>
      </div>
      <p class="adm-muted adm-small" style="margin-bottom:1rem">People sign up under blog posts and confirm by email. To send a post, open it under Blog and click "Email to subscribers".</p>
      {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? <div class="adm-card adm-empty"><p>No subscribers here yet.</p></div> : (
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Email</th><th>Status</th><th>Signed up</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr>
                  <td>{s.email}</td>
                  <td><span class={`adm-pill ${s.status === 'confirmed' ? 'published' : s.status === 'pending' ? 'pending' : 'rejected'}`}>{s.status}</span></td>
                  <td class="adm-small">{fmtDate(s.created_at)}</td>
                  <td class="adm-row-actions"><button class="adm-btn sm danger" onClick={() => remove(s)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

interface Redirect { from_path: string; to_path: string; permanent: boolean; created_at?: string }

export function Redirects() {
  const [list, setList] = useState<Redirect[] | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [permanent, setPermanent] = useState(true);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const load = async () => { const { data } = await db()!.from('redirects').select('*').order('created_at', { ascending: false }); setList((data as Redirect[]) ?? []); };
  useEffect(() => { load(); }, []);

  const norm = (p: string) => '/' + p.trim().replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '').replace(/\/+$/, '');
  async function add(e: Event) {
    e.preventDefault();
    const f = norm(from);
    const t = /^https?:\/\//i.test(to.trim()) ? to.trim() : norm(to);
    if (f === '/' || f === t) { setMsg({ kind: 'error', text: 'Enter two different addresses (the old one can\'t be the homepage).' }); return; }
    const { error } = await db()!.from('redirects').upsert({ from_path: f, to_path: t, permanent });
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setFrom(''); setTo(''); setMsg({ kind: 'ok', text: `${f} now redirects to ${t}.` }); load();
  }
  async function remove(r: Redirect) {
    await db()!.from('redirects').delete().eq('from_path', r.from_path);
    load();
  }

  return (
    <>
      <form class="adm-card adm-form" onSubmit={add}>
        <h2>Add a redirect</h2>
        <p class="adm-muted adm-small">Send visitors from an old address to a new one. Redirects apply to addresses that don't have a page. Changing a page's URL adds one automatically.</p>
        <div class="adm-grid2">
          <label class="adm-field"><span>Old address</span><input class="adm-input" required placeholder="/old-page" value={from} onInput={(e) => setFrom(e.currentTarget.value)} /></label>
          <label class="adm-field"><span>New address</span><input class="adm-input" required placeholder="/new-page or https://…" value={to} onInput={(e) => setTo(e.currentTarget.value)} /></label>
        </div>
        <label class="adm-check"><input type="checkbox" checked={permanent} onChange={(e) => setPermanent(e.currentTarget.checked)} /> Permanent (301). Untick for temporary (302).</label>
        {msg && <p class={`adm-msg ${msg.kind}`} style="margin-top:.8rem">{msg.text}</p>}
        <div class="adm-actions" style="margin-top:.8rem"><button class="adm-btn primary">Add redirect</button></div>
      </form>
      {list === null ? <p class="adm-muted">Loading…</p> : list.length === 0 ? <div class="adm-card adm-empty"><p>No redirects yet.</p></div> : (
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>From</th><th>To</th><th>Type</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr>
                  <td><code>{r.from_path}</code></td>
                  <td><a class="adm-link" href={r.to_path.startsWith("/") ? siteUrl(r.to_path) : r.to_path} target="_blank" rel="noopener">{r.to_path}</a></td>
                  <td class="adm-small">{r.permanent ? '301 permanent' : '302 temporary'}</td>
                  <td class="adm-row-actions"><button class="adm-btn sm danger" onClick={() => remove(r)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
