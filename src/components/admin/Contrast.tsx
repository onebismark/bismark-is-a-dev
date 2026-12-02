// Live readability check for the Colours editor (WCAG contrast ratios).
const BUILT_IN = {
  dark: { bg: '#09090e', surface: '#0f0f17', text: '#edeae2', muted: '#9d99ab', accent: '#cfaa5a' },
  light: { bg: '#f5f3ee', surface: '#ffffff', text: '#1c1a16', muted: '#5c5348', accent: '#7a5414' },
};

function lum(hex: string) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function ratio(a: string, b: string) {
  const la = lum(a), lb = lum(b);
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

type Colors = { bg: string; surface: string; text: string; muted: string; accent: string };

export function ContrastCheck({ theme }: { theme: { dark: Partial<Colors>; light: Partial<Colors> } }) {
  const rows: { mode: string; label: string; fg: string; bg: string; need: number; r: number | null }[] = [];
  for (const mode of ['dark', 'light'] as const) {
    const c = Object.fromEntries(Object.entries(BUILT_IN[mode]).map(([k, v]) => [k, (theme[mode]?.[k as keyof Colors] || v) as string])) as Colors;
    const add = (label: string, fg: string, bg: string, need: number) => rows.push({ mode, label, fg, bg, need, r: ratio(fg, bg) });
    add('Text on background', c.text, c.bg, 4.5);
    add('Text on cards', c.text, c.surface, 4.5);
    add('Secondary text on background', c.muted, c.bg, 4.5);
    add('Secondary text on cards', c.muted, c.surface, 4.5);
    add('Accent (links, labels) on background', c.accent, c.bg, 4.5);
    add('Accent on cards', c.accent, c.surface, 3);
  }
  const bad = rows.filter((r) => r.r !== null && r.r < r.need);
  return (
    <section class="adm-card adm-contrast" aria-labelledby="contrast-h">
      <h2 id="contrast-h">Readability check</h2>
      <p class="adm-muted adm-small">Text needs a contrast of at least 4.5:1 to be easy to read (WCAG AA). {bad.length ? `${bad.length} combination${bad.length === 1 ? ' is' : 's are'} too low; adjust the colours marked ✗.` : 'All combinations pass. ✓'}</p>
      <table class="adm-table">
        <thead><tr><th>Mode</th><th>Combination</th><th>Sample</th><th>Contrast</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const ok = r.r === null || r.r >= r.need;
            return (
              <tr class={ok ? '' : 'adm-bad'}>
                <td class="adm-small">{r.mode}</td>
                <td class="adm-small">{r.label}</td>
                <td><span class="adm-swatch" style={`color:${r.fg};background:${r.bg}`}>Aa Sample</span></td>
                <td class="adm-small">{r.r === null ? 'invalid colour' : `${r.r.toFixed(2)}:1`} {ok ? '✓' : `✗ needs ${r.need}:1`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
