// Homepage "My space" cards: which ones show, in what order (Dashboard → Homepage → Cards).
import { defaults, type HomeContent } from '../content/defaults';

export const HOME_CARDS = {
  now: 'Now',
  writing: 'Latest blog posts',
  projects: 'Projects',
  study: 'Studying',
  learning: 'Currently learning',
  github: 'GitHub repositories',
  setup: 'Setup',
  photos: 'Photography',
  markmix: 'Markmix Digital',
  signoff: '“Say hello” box at the bottom',
} as const;
export type HomeCardId = keyof typeof HOME_CARDS;

/** Width each card prefers on a wide screen (out of 3 columns). */
const WIDE: Record<HomeCardId, number> = { now: 2, writing: 1, projects: 2, study: 1, learning: 1, github: 2, setup: 2, photos: 2, markmix: 1, signoff: 3 };

/** The cards in order, each shown or hidden. Older saved settings (on/off switches only) keep working. */
export function homeCards(home: HomeContent): { id: HomeCardId; show: boolean }[] {
  const ids = Object.keys(HOME_CARDS) as HomeCardId[];
  const saved = Array.isArray(home.space?.cards) ? home.space.cards : null;
  if (saved && saved.length) {
    const rows = saved.filter((r, i) => r && r.id in HOME_CARDS && saved.findIndex((x) => x?.id === r.id) === i) as { id: HomeCardId; show: boolean }[];
    return [...rows, ...ids.filter((id) => !rows.some((r) => r.id === id)).map((id) => ({ id, show: false }))];
  }
  const old = { ...defaults.home.space.show, ...(home.space?.show ?? {}) } as Record<string, boolean>;
  const order: HomeCardId[] = ['now', 'study', 'writing', 'projects', 'learning', 'github', 'setup', 'photos', 'markmix', 'signoff'];
  return order.map((id) => ({ id, show: id === 'signoff' ? true : old[id] !== false }));
}

/**
 * Widths that fill every row, so there are no empty gaps whatever cards are on or in what order:
 * a card that would leave a gap at the end of its row grows to fill it.
 */
export function fillRows(prefs: number[], cols: number): number[] {
  const out: number[] = [];
  let used = 0;
  prefs.forEach((p, i) => {
    let w = Math.min(p, cols);
    if (used + w > cols) { if (out.length) out[out.length - 1] += cols - used; used = 0; }
    const next = prefs[i + 1];
    const left = cols - used - w;
    if (left > 0 && (next === undefined || Math.min(next, cols) > left)) w += left;
    out.push(w);
    used = (used + w) % cols;
  });
  return out;
}

export const widthFor = (id: HomeCardId) => WIDE[id];
