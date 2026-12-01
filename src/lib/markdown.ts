import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/** Markdown → safe HTML. Guest posts are written by outsiders, so everything is sanitized. */
export function renderMarkdown(md: string): string {
  const raw = marked.parse(md || '', { async: false, gfm: true, breaks: false }) as string;
  return sanitizeHtml(raw, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'del', 'figure', 'figcaption']),
    allowedAttributes: {
      a: ['href', 'title', 'rel', 'target'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      code: ['class'],
      '*': ['id'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy', decoding: 'async' } }),
      a: (tag, attribs) =>
        /^https?:\/\//.test(attribs.href || '') && !attribs.href.includes('lordbismark.me')
          ? { tagName: 'a', attribs: { ...attribs, rel: 'noopener nofollow' } }
          : { tagName: 'a', attribs },
    },
  });
}

export function readingTime(md: string) {
  const words = (md || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
