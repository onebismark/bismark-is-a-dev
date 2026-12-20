// MXPass app: anonymous usage, downloads and feedback, all in one place.
//  - Usage comes from the apps' daily update check (only installs with "Check for updates" on are counted).
//    The server keeps one number per day, platform and version: no IDs, no IP addresses.
//  - Downloads are GitHub's own counters for each file on the Releases page.
//  - Feedback sent from inside the apps lands in Messages (marked "mxpass") and in hello@lordbismark.me.
import { useEffect, useState } from 'preact/hooks';
import { db, fmtDate, friendlyError } from './db';
import type { Nav } from './AdminApp';
import { Bars } from './Insights';

const REPO = 'onebismark/onebismark-mxpass';
const PLATFORMS: Record<string, string> = { web: 'Web', android: 'Android', windows: 'Windows' };

interface Usage { day: string; platform: string; version: string; active: number; installs: number }
interface Asset { name: string; download_count: number }
interface Release { tag_name: string; html_url: string; published_at: string; assets: Asset[] }

const fileKind = (n: string) =>
  /\.apk$/i.test(n) ? 'Android' : /\.msi$/i.test(n) || /_x64-setup\.exe$/i.test(n) ? 'Windows (small installer)'
    : /^MXPass-Setup/i.test(n) ? 'Windows (installer)' : /Portable/i.test(n) ? 'Windows (portable)' : /win-x64\.zip$/i.test(n) ? 'Windows (zip)' : /web/i.test(n) ? 'Web files' : 'Other';

export function MxpassStats({ nav }: { nav: Nav }) {
  const [range, setRange] = useState(30);
  const [rows, setRows] = useState<Usage[] | null>(null);
  const [error, setError] = useState('');
  const [releases, setReleases] = useState<Release[] | null>(null);
  const [relError, setRelError] = useState('');
  const [unread, setUnread] = useState<number | null>(null);
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    setRows(null);
    const since = new Date(Date.now() - (range - 1) * 864e5).toISOString().slice(0, 10);
    db()!.from('mxpass_usage').select('day,platform,version,active,installs').gte('day', since).limit(5000).then(({ data, error }) => {
      if (error) setError(friendlyError(error.message));
      setRows((data as Usage[]) ?? []);
    });
  }, [range]);

  useEffect(() => {
    fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`GitHub answered ${r.status}`))))
      .then((d) => setReleases(d as Release[]))
      .catch((e) => { setRelError(String(e.message || e)); setReleases([]); });
    const q = db()!.from('messages').select('id,is_read', { count: 'exact' }).eq('source', 'mxpass');
    q.then(({ data, count }) => { setTotal(count ?? 0); setUnread(((data as { is_read: boolean }[]) ?? []).filter((m) => !m.is_read).length); });
  }, []);

  const days: { day: string; active: number }[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    days.push({ day: d, active: (rows ?? []).filter((r) => r.day === d).reduce((s, r) => s + r.active, 0) });
  }
  const today = days.at(-1)?.active ?? 0;
  const avg = rows ? Math.round(days.reduce((s, d) => s + d.active, 0) / range) : 0;
  const peak = Math.max(0, ...days.map((d) => d.active));
  const installs = (rows ?? []).reduce((s, r) => s + r.installs, 0);
  const sumBy = (key: 'platform' | 'version', recent: number) => {
    const from = new Date(Date.now() - (recent - 1) * 864e5).toISOString().slice(0, 10);
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.day >= from) m.set(key === 'platform' ? PLATFORMS[r.platform] ?? r.platform : `v${r.version}`, (m.get(key === 'platform' ? PLATFORMS[r.platform] ?? r.platform : `v${r.version}`) ?? 0) + r.active);
    return [...m].map(([k, v]) => [k, Math.round(v / recent)] as [string, number]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  };
  const downloads = (releases ?? []).reduce((s, r) => s + r.assets.reduce((a, x) => a + x.download_count, 0), 0);
  const byKind = new Map<string, number>();
  for (const r of releases ?? []) for (const a of r.assets) byKind.set(fileKind(a.name), (byKind.get(fileKind(a.name)) ?? 0) + a.download_count);
  const W = 720, H = 140, bw = W / days.length, max = Math.max(1, peak);

  return (
    <>
      <div class="adm-toolbar">
        <div class="adm-seg" role="group" aria-label="Range">
          {[7, 30, 90].map((n) => <button aria-pressed={range === n} onClick={() => setRange(n)}>{n} days</button>)}
        </div>
        <a class="adm-btn" href={`https://github.com/${REPO}/releases`} target="_blank" rel="noopener">Releases page</a>
      </div>
      <p class="adm-muted adm-small" style="margin-bottom:1rem">
        Counted without IDs, cookies or IP addresses. Each app that has "Check for updates" on asks once a day and sends only its version and platform,
        so "active" means installs that opened MXPass that day. Installs with update checks off are never counted.
      </p>
      {error && <p class="adm-msg error">{error}</p>}
      <div class="adm-tiles adm-tiles-4">
        <div class="adm-tile"><span class="adm-tile-n">{rows ? today.toLocaleString() : '…'}</span><span class="adm-tile-l">Active today</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{rows ? avg.toLocaleString() : '…'}</span><span class="adm-tile-l">Daily active (average, {range} days)</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{rows ? installs.toLocaleString() : '…'}</span><span class="adm-tile-l">New installs ({range} days)</span></div>
        <div class="adm-tile"><span class="adm-tile-n">{releases ? downloads.toLocaleString() : '…'}</span><span class="adm-tile-l">Downloads (all releases)</span></div>
      </div>
      <section class="adm-card" style="margin-bottom:1rem">
        <h2>Active installs per day</h2>
        <svg class="adm-chart" viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label={`Active MXPass installs per day over the last ${range} days`}>
          {days.map((d, i) => {
            const h = (d.active / max) * H;
            return <rect x={i * bw + 1} y={H - h} width={Math.max(1, bw - 2)} height={Math.max(h, d.active ? 2 : 0)} rx="2" fill="var(--gold)"><title>{`${d.day}: ${d.active} active`}</title></rect>;
          })}
          <line x1="0" y1={H + 0.5} x2={W} y2={H + 0.5} stroke="var(--border)" />
          <text x="0" y={H + 16} fill="var(--muted2)" font-size="11">{days[0]?.day.slice(5)}</text>
          <text x={W} y={H + 16} fill="var(--muted2)" font-size="11" text-anchor="end">{days.at(-1)?.day.slice(5)}</text>
        </svg>
      </section>
      <div class="adm-cols">
        <section class="adm-card"><h2>By platform (daily average, 7 days)</h2><Bars items={sumBy('platform', 7)} empty="No check-ins yet." /></section>
        <section class="adm-card"><h2>By version (daily average, 7 days)</h2><Bars items={sumBy('version', 7)} empty="No check-ins yet." /></section>
      </div>
      <div class="adm-cols" style="margin-top:1rem">
        <section class="adm-card">
          <h2>Downloads by file type</h2>
          {relError ? <p class="adm-muted">Couldn't reach GitHub ({relError}). Try again later.</p> : <Bars items={[...byKind].sort((a, b) => b[1] - a[1])} empty={releases ? 'No downloads yet.' : 'Loading…'} />}
        </section>
        <section class="adm-card">
          <h2>Feedback</h2>
          <p>{total === null ? 'Loading…' : `${total} message${total === 1 ? '' : 's'} from inside the app${unread ? `, ${unread} unread` : ''}.`}</p>
          <p class="adm-muted adm-small">They also arrive at hello@lordbismark.me. Open one in Messages to reply.</p>
          <div class="adm-actions"><button class="adm-btn" onClick={() => nav.go('messages')}>Open Messages</button></div>
        </section>
      </div>
      {!!releases?.length && (
        <section style="margin-top:1rem">
          <h2 style="margin-bottom:.6rem">Downloads per release</h2>
          <div class="adm-table-wrap">
            <table class="adm-table">
              <thead><tr><th>Release</th><th>Published</th><th>Android</th><th>Windows</th><th>Total</th></tr></thead>
              <tbody>
                {releases.map((r) => {
                  const a = r.assets.filter((x) => fileKind(x.name) === 'Android').reduce((s, x) => s + x.download_count, 0);
                  const w = r.assets.filter((x) => fileKind(x.name).startsWith('Windows')).reduce((s, x) => s + x.download_count, 0);
                  return <tr><td><a href={r.html_url} target="_blank" rel="noopener">{r.tag_name}</a></td><td>{fmtDate(r.published_at)}</td><td>{a}</td><td>{w}</td><td>{r.assets.reduce((s, x) => s + x.download_count, 0)}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
