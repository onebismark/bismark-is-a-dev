// Turns each Markmix Radio card in a post (see lib/markdown.ts) into a small live player.
// Without JavaScript the card stays a plain link to the station, so it always works.
//
// One <audio> element is shared by every card on the page, so two cards never play over each other.
// Pausing stops the download completely (a live stream would otherwise keep using data), and pressing
// play again reconnects to the live edge instead of resuming minutes behind.

const STATION = 'https://radio.lordbismark.me';
const POLL_MS = 15_000;
const SLOW_MS = 6_000; // after this, explain that the station may be waking up
const GIVE_UP_MS = 90_000;

type Now = { title?: string; artist?: string; art?: string | null; live?: boolean; who?: string | null; idle?: boolean };
type State = 'idle' | 'loading' | 'slow' | 'playing' | 'error';

const ICONS = {
  play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
  wait: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" class="radio-card__spin"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="32 18" stroke-linecap="round"/></svg>',
};

const cards: HTMLElement[] = [];
let audio: HTMLAudioElement | null = null;
let state: State = 'idle';
let now: Now | null = null;
let pollTimer = 0, slowTimer = 0, giveUpTimer = 0;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function nowLine(n: Now | null): string {
  if (!n || n.idle) return '';
  if (n.live) return `On air: ${n.title || (n.who ? `Live with ${n.who}` : 'a live show')}`;
  const song = [n.artist, n.title].filter(Boolean).join(' – ');
  return song ? `Now playing: ${song}` : '';
}

function statusText(): string {
  switch (state) {
    case 'loading': return 'Connecting to the station…';
    case 'slow': return 'Waking the station up. This can take about a minute.';
    case 'error': return 'Couldn’t reach the station. Press play to try again.';
    case 'playing': return nowLine(now) || 'Playing live from Kumasi.';
    default: return nowLine(now) || 'Live from Kumasi. Press play to listen right here.';
  }
}

function render() {
  const playing = state === 'playing';
  const busy = state === 'loading' || state === 'slow';
  const art = now?.art ? STATION + now.art : '';
  for (const card of cards) {
    card.classList.toggle('is-playing', playing);
    card.classList.toggle('is-busy', busy);
    card.classList.toggle('is-error', state === 'error');
    const btn = card.querySelector<HTMLButtonElement>('.radio-card__play')!;
    btn.innerHTML = playing ? ICONS.pause : busy ? ICONS.wait : ICONS.play;
    btn.setAttribute('aria-label', playing || busy ? 'Stop Markmix Radio' : 'Play Markmix Radio');
    btn.setAttribute('aria-pressed', String(playing || busy));
    card.querySelector('.radio-card__line')!.textContent = statusText();
    const img = card.querySelector<HTMLImageElement>('.radio-card__art')!;
    if (art && playing) { if (img.getAttribute('src') !== art) img.src = art; img.hidden = false; } else img.hidden = true;
  }
  if ('mediaSession' in navigator && playing) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: now?.live ? (now.title || 'Live show') : (now?.title || 'Markmix Radio'),
      artist: now?.live ? 'Markmix Radio (live)' : (now?.artist || 'Markmix Radio'),
      album: 'Markmix Radio',
      artwork: art ? [{ src: art, sizes: '512x512' }] : [],
    });
  }
}

function setState(s: State) { state = s; render(); }

async function refreshNow() {
  try {
    const res = await fetch(`${STATION}/api/now`, { cache: 'no-store' });
    if (!res.ok) return;
    now = (await res.json()) as Now;
    render();
  } catch { /* the station may be asleep; the player still works */ }
}

function clearTimers() { clearTimeout(slowTimer); clearTimeout(giveUpTimer); }

function stop(next: State = 'idle') {
  clearTimers(); clearInterval(pollTimer);
  if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); } // stops the download
  setState(next);
}

function start() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('playing', () => { clearTimers(); setState('playing'); });
    audio.addEventListener('waiting', () => { if (state === 'playing') setState('loading'); });
    audio.addEventListener('error', () => { if (audio?.getAttribute('src')) stop('error'); });
    audio.addEventListener('pause', () => { if (state === 'playing') stop(); }); // paused from the lock screen
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => start());
      navigator.mediaSession.setActionHandler('pause', () => stop());
      navigator.mediaSession.setActionHandler('stop', () => stop());
    }
  }
  // Data saver on? Use the lighter stream (about 22 MB an hour).
  const low = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  audio.src = `${STATION}/${low ? 'stream-low' : 'stream'}?t=${Date.now()}`; // fresh connection = live edge
  setState('loading');
  slowTimer = window.setTimeout(() => { if (state === 'loading') setState('slow'); }, SLOW_MS);
  giveUpTimer = window.setTimeout(() => { if (state !== 'playing') stop('error'); }, GIVE_UP_MS);
  audio.play().catch(() => { if (state !== 'playing') stop('error'); });
  refreshNow();
  clearInterval(pollTimer);
  pollTimer = window.setInterval(refreshNow, POLL_MS);
}

function upgrade(link: HTMLAnchorElement) {
  const title = link.querySelector('.radio-card__title')?.textContent || 'Markmix Radio';
  const card = document.createElement('div');
  card.className = 'radio-card is-player';
  card.innerHTML =
    `<button type="button" class="radio-card__play" aria-label="Play Markmix Radio" aria-pressed="false">${ICONS.play}</button>` +
    `<img class="radio-card__art" alt="" width="44" height="44" hidden />` +
    `<span class="radio-card__text"><span class="radio-card__title">${esc(title)}</span>` +
    `<span class="radio-card__line" aria-live="polite"></span></span>` +
    `<span class="radio-card__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>` +
    `<a class="radio-card__open" href="${esc(link.href)}" rel="noopener">Open station</a>`;
  card.querySelector('.radio-card__play')!.addEventListener('click', () => (state === 'idle' || state === 'error' ? start() : stop()));
  link.replaceWith(card);
  cards.push(card);
}

const links = [...document.querySelectorAll<HTMLAnchorElement>('a.radio-card')];
if (links.length) {
  links.forEach(upgrade);
  render();
  // Ask what's on once a card comes into view. This also wakes the station's server early,
  // so pressing play is quicker.
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); refreshNow(); }
  });
  cards.forEach((c) => io.observe(c));
}
