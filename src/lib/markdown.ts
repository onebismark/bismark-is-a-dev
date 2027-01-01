import { Marked } from 'marked';

// Markdown → HTML for blog posts.
// Guest posts come from outsiders, so this renderer never lets raw HTML through
// (it's shown as text) and only allows http(s), mailto, relative and #anchor links.

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function safeUrl(raw: string | null | undefined): string | null {
  const url = (raw || '').trim();
  if (!url || url.startsWith('//')) return null;
  if (/^(https?:|mailto:)/i.test(url) || /^[/#?]/.test(url) || !/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
  return null; // javascript:, data:, vbscript:, etc.
}

// A paragraph that is only a link to the radio station (bold or not) becomes a play card.
// The link text becomes the card's title, so each post keeps its own wording.
const RADIO = /^https:\/\/radio\.lordbismark\.me(\/(?!stream)[^\s]*)?$/i;

type InlineToken = { type: string; href?: string; raw?: string; tokens?: InlineToken[] };
function onlyLink(tokens: InlineToken[]): InlineToken | null {
  const real = tokens.filter((t) => !(t.type === 'text' && !(t.raw || '').trim()));
  if (real.length !== 1) return null;
  const t = real[0];
  if (t.type === 'link') return t;
  if ((t.type === 'strong' || t.type === 'em') && t.tokens) return onlyLink(t.tokens);
  return null;
}

function radioCard(href: string, label: string): string {
  return `<a class="radio-card" href="${esc(href)}" rel="noopener">`
    + `<span class="radio-card__play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg></span>`
    + `<span class="radio-card__text"><span class="radio-card__title">${label}</span>`
    + `<span class="radio-card__line">Markmix Radio, online from Kumasi. Music, talk and your voice on air.</span></span>`
    + `<span class="radio-card__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`
    + `</a>`;
}

const md = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    paragraph({ tokens }) {
      const link = onlyLink(tokens as InlineToken[]);
      const url = link && safeUrl(link.href);
      if (link && url && RADIO.test(url)) {
        const label = this.parser.parseInline((link.tokens || []) as never).replace(/<[^>]+>/g, '');
        return radioCard(url, label || 'Listen to Markmix Radio') + '\n';
      }
      return `<p>${this.parser.parseInline(tokens)}</p>\n`;
    },
    html({ text }) {
      return esc(text);
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const url = safeUrl(href);
      if (!url) return inner;
      const external = /^https?:/i.test(url) && !/^https?:\/\/(www\.)?lordbismark\.me/i.test(url);
      return `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ''}${external ? ' rel="noopener nofollow"' : ''}>${inner}</a>`;
    },
    image({ href, title, text }) {
      const url = safeUrl(href);
      if (!url) return esc(text);
      return `<img src="${esc(url)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy" decoding="async" />`;
    },
  },
});

export function renderMarkdown(source: string | null | undefined): string {
  try {
    return md.parse(source || '', { async: false }) as string;
  } catch (e) {
    console.error('[markdown]', e);
    return `<p>${esc(source || '')}</p>`;
  }
}

export { readingTime, formatDate } from './text';
