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

const md = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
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
