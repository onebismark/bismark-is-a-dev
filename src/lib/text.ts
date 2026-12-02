// Small helpers with no dependencies (safe to import anywhere).

export function readingTime(md: string | null | undefined) {
  const words = (md || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Plain text from HTML or Markdown (good enough for descriptions and word counts). */
export function plainText(src: string | null | undefined): string {
  return (src || '')
    .replace(/<(script|style|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|]+/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Shorten to at most `max` characters, ending on a whole word. */
export function clip(text: string, max = 160): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,.;:—–-]+$/, '')}…`;
}

/** A search description made from page text, for pages that don't have one. */
export function autoDescription(src: string | null | undefined, max = 158): string {
  const text = plainText(src);
  // skip a leading short label / heading-ish fragment if the text is long enough
  return text.length > 40 ? clip(text, max) : '';
}

/** Accepts either a verification code or the whole <meta ... content="..."> tag. */
export function verificationCode(v: string | null | undefined): string {
  const s = (v || '').trim();
  const m = s.match(/content\s*=\s*["']([^"']+)["']/i);
  return (m ? m[1] : s).replace(/[^A-Za-z0-9_\-=.]/g, '').slice(0, 120);
}
