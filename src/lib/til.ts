import type { TilEntry } from '../content/defaults';

export interface TilNote { id: string; date: string; title: string; text: string; tags: string[]; link: string }

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** Notes with a title, newest first (undated ones keep their place at the end), each with a stable #id. */
export function tilNotes(entries: TilEntry[] | undefined): TilNote[] {
  const seen = new Map<string, number>();
  const list = (entries ?? [])
    .filter((e) => e?.title?.trim())
    .map((e, i) => ({
      i,
      date: /^\d{4}-\d{2}-\d{2}$/.test(e.date?.trim() ?? '') ? e.date.trim() : '',
      title: e.title.trim(),
      text: e.text ?? '',
      tags: (e.tags ?? []).map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
      link: e.link?.trim() ?? '',
    }))
    .sort((a, b) => (a.date && b.date ? b.date.localeCompare(a.date) || a.i - b.i : a.date ? -1 : b.date ? 1 : a.i - b.i));
  return list.map(({ i: _i, ...n }) => {
    const base = [n.date, slug(n.title)].filter(Boolean).join('-') || 'note';
    const k = (seen.get(base) ?? 0) + 1;
    seen.set(base, k);
    return { ...n, id: k > 1 ? `${base}-${k}` : base };
  });
}
