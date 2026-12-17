// A dashboard page's own JavaScript (its "Page JS" box, plus any <script> written in its HTML) is served
// as a separate file, /api/page-js, instead of being put inside the page. That lets the site's
// Content-Security-Policy forbid inline scripts (much safer), while page scripts keep working.
import type { SitePage } from './content';

const INLINE = /<script\b(?![^>]*\bsrc\s*=)([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const DATA_TYPE = /\btype\s*=\s*["']?(application\/(ld\+)?json|text\/(plain|template|html)|importmap|speculationrules)/i;

/** The page HTML without its runnable inline scripts, and those scripts (then Page JS) as one file. */
export function splitPageScripts(page: Pick<SitePage, 'body_html' | 'page_js'>): { html: string; js: string } {
  const pieces: string[] = [];
  const html = (page.body_html ?? '').replace(INLINE, (all, attrs: string, code: string) => {
    if (DATA_TYPE.test(attrs)) return all; // data, not code: allowed inline
    if (code.trim()) pieces.push(code.trim());
    return '';
  });
  if (page.page_js?.trim()) pieces.push(page.page_js.trim());
  // Joined in page order, like separate <script> tags sharing one global scope.
  return { html, js: pieces.map((c) => `${c}\n;`).join('\n') };
}

/** Short fingerprint of the script, so browsers cache it until it changes. */
export async function scriptVersion(js: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(js));
  return [...new Uint8Array(digest)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
}
