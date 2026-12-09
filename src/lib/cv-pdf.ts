// The CV as a clean, printable A4 PDF (/cv.pdf), made from the same text as /cv.
// Uses Helvetica so it stays small and reads well in recruiters' applicant-tracking systems.
import { PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { CvContent } from '../content/defaults';

const W = 595.28, H = 841.89, M = 50;
const C = { ink: rgb(0.11, 0.1, 0.09), muted: rgb(0.36, 0.33, 0.3), gold: rgb(0.48, 0.33, 0.08), line: rgb(0.85, 0.83, 0.79) };

/** Helvetica only knows Western characters: swap the common extras, drop anything else. */
function clean(font: PDFFont, s: string): string {
  const swapped = String(s ?? '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[→➔]/g, '->').replace(/•/g, '•').replace(/[   ]/g, ' ')
    .replace(/\r/g, '');
  let out = '';
  for (const ch of swapped) {
    try { font.encodeText(ch); out += ch; } catch { /* not in the font: skip */ }
  }
  return out;
}

class Writer {
  page!: PDFPage;
  y = 0;
  constructor(public pdf: PDFDocument, public reg: PDFFont, public bold: PDFFont, public ital: PDFFont, public footer: string) {}
  newPage() { this.page = this.pdf.addPage([W, H]); this.y = H - M; }
  ensure(h: number) { if (this.y - h < M + 18) this.newPage(); }
  w(s: string, size: number, f: PDFFont) { return f.widthOfTextAtSize(s, size); }
  wrap(s: string, size: number, f: PDFFont, max: number): string[] {
    const lines: string[] = [];
    for (const para of clean(f, s).split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const t = line ? `${line} ${word}` : word;
        if (this.w(t, size, f) > max && line) { lines.push(line); line = word; } else line = t;
      }
      lines.push(line);
    }
    return lines;
  }
  text(s: string, x: number, y: number, size: number, f: PDFFont, color = C.ink) { this.page.drawText(clean(f, s), { x, y, size, font: f, color }); }
  para(s: string, opts: { size?: number; f?: PDFFont; color?: typeof C.ink; x?: number; max?: number; lh?: number } = {}) {
    const { size = 10, f = this.reg, color = C.ink, x = M, max = W - M - x, lh = 1.45 } = opts;
    for (const l of this.wrap(s, size, f, max)) { this.ensure(size * lh); this.text(l, x, this.y - size, size, f, color); this.y -= size * lh; }
  }
  link(x: number, y: number, w: number, h: number, url: string) {
    const annot = this.pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y, x + w, y + h], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) } });
    const ref = this.pdf.context.register(annot);
    const existing = this.page.node.lookup(PDFName.of('Annots'));
    if (existing) (existing as unknown as { push: (r: unknown) => void }).push(ref);
    else this.page.node.set(PDFName.of('Annots'), this.pdf.context.obj([ref]));
  }
  heading(s: string) {
    // Never leave a heading alone at the bottom of a page.
    this.ensure(100);
    this.y -= 14;
    const t = clean(this.bold, s.toUpperCase());
    this.text(t, M, this.y - 9, 9, this.bold, C.gold);
    const tw = this.w(t, 9, this.bold) + 8;
    this.page.drawLine({ start: { x: M + tw, y: this.y - 6 }, end: { x: W - M, y: this.y - 6 }, thickness: 0.6, color: C.line });
    this.y -= 20;
  }
}

export async function cvPdf(cv: CvContent, site: string, label = 'CV', path = '/cv'): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${cv.name} — ${label}`);
  pdf.setAuthor(cv.name);
  pdf.setSubject(cv.headline || 'Curriculum vitae');
  pdf.setCreator(site.replace(/^https?:\/\//, ''));
  pdf.setProducer(site.replace(/^https?:\/\//, ''));
  const [reg, bold, ital] = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique].map((f) => pdf.embedFont(f)));
  const d = new Writer(pdf, reg, bold, ital, '');
  d.newPage();

  // Name, headline and contact line.
  d.text(cv.name, M, d.y - 24, 24, bold);
  d.y -= 32;
  if (cv.headline) { d.para(cv.headline, { size: 11.5, f: ital, color: C.muted }); d.y -= 2; }
  const bits: { t: string; url?: string }[] = [];
  if (cv.location) bits.push({ t: cv.location });
  if (cv.showEmail && cv.email) bits.push({ t: cv.email, url: `mailto:${cv.email}` });
  if (cv.phone) bits.push({ t: cv.phone, url: `tel:${cv.phone.replace(/[^\d+]/g, '')}` });
  for (const l of cv.links ?? []) if (l?.label && l?.href) bits.push({ t: l.label, url: l.href.startsWith('/') ? site + l.href : l.href });
  if (bits.length) {
    const size = 9, sep = '   ·   ';
    let x = M;
    d.y -= 4;
    d.ensure(14);
    for (const [i, b] of bits.entries()) {
      const t = clean(reg, b.t);
      const tw = d.w(t, size, reg);
      const sw = i ? d.w(sep, size, reg) : 0;
      if (x + sw + tw > W - M) { x = M; d.y -= 13; d.ensure(14); }
      else if (i) { d.text(sep, x, d.y - size, size, reg, C.line); x += sw; }
      d.text(t, x, d.y - size, size, reg, b.url ? C.ink : C.muted);
      if (b.url) d.link(x, d.y - size - 2, tw, size + 3, b.url);
      x += tw;
    }
    d.y -= 16;
  }
  d.page.drawLine({ start: { x: M, y: d.y }, end: { x: W - M, y: d.y }, thickness: 1, color: C.ink });
  d.y -= 4;

  if (cv.about) {
    d.heading('About me');
    for (const p of cv.about.split(/\n{2,}/)) { d.para(p, { size: 10, color: C.ink }); d.y -= 4; }
  }

  for (const s of cv.sections ?? []) {
    const entries = (s?.entries ?? []).filter((e) => e?.title || e?.text);
    if (!s?.title || !entries.length) continue;
    d.heading(s.title);
    if (s.columns) {
      // Compact: "Title: text" lines (skills).
      for (const e of entries) {
        d.ensure(16);
        const label = e.title ? `${clean(bold, e.title)}: ` : '';
        const lw = label ? d.w(label, 10, bold) : 0;
        const lines = d.wrap(e.text || (e.bullets ?? []).join(', '), 10, reg, W - 2 * M - lw);
        if (label) d.text(label, M, d.y - 10, 10, bold);
        for (const [i, l] of lines.entries()) {
          if (i) d.ensure(14.5);
          d.text(l, M + lw, d.y - 10, 10, reg, C.ink);
          d.y -= 14.5;
        }
        d.y -= 2;
      }
      continue;
    }
    for (const e of entries) {
      const dw = e.dates ? d.w(clean(reg, e.dates), 9, reg) : 0;
      const titleLines = d.wrap(e.title || '', 10.5, bold, W - 2 * M - dw - 14);
      // Keep each entry on one page when it fits.
      const sub0 = [e.org, e.place].filter(Boolean).join(', ');
      const height = titleLines.length * 14
        + (sub0 ? d.wrap(sub0, 9.5, ital, W - 2 * M).length * 13.3 : 0)
        + (e.text ? d.wrap(e.text, 9.8, reg, W - 2 * M).length * 14.2 + 1 : 0)
        + (e.bullets ?? []).filter(Boolean).reduce((n, b) => n + d.wrap(b, 9.8, reg, W - 2 * M - 12).length * 14, 2);
      d.ensure(Math.min(height, H - 2 * M - 40));
      if (e.dates) d.text(e.dates, W - M - dw, d.y - 10.5, 9, reg, C.muted);
      for (const l of titleLines) { d.text(l, M, d.y - 10.5, 10.5, bold); d.y -= 14; }
      const sub = [e.org, e.place].filter(Boolean).join(', ');
      if (sub) d.para(sub, { size: 9.5, f: ital, color: C.gold, lh: 1.4 });
      if (e.text) { d.y -= 1; d.para(e.text, { size: 9.8, color: C.ink }); }
      const bullets = (e.bullets ?? []).filter(Boolean);
      if (bullets.length) d.y -= 2;
      for (const b of bullets) {
        const lines = d.wrap(b, 9.8, reg, W - 2 * M - 12);
        d.ensure(14);
        d.text('•', M + 2, d.y - 9.8, 9.8, reg, C.gold);
        for (const l of lines) { d.ensure(14); d.text(l, M + 12, d.y - 9.8, 9.8, reg, C.ink); d.y -= 14; }
      }
      d.y -= 7;
    }
  }

  // Small footer on every page.
  const pages = pdf.getPages();
  const foot = clean(reg, [`${cv.name} — ${label}`, cv.updated ? `Updated ${cv.updated}` : '', `${site.replace(/^https?:\/\//, '')}${path}`].filter(Boolean).join('   ·   '));
  pages.forEach((p, i) => {
    p.drawText(foot, { x: M, y: 28, size: 7.5, font: reg, color: C.muted });
    const n = `${i + 1} / ${pages.length}`;
    p.drawText(n, { x: W - M - reg.widthOfTextAtSize(n, 7.5), y: 28, size: 7.5, font: reg, color: C.muted });
  });
  return pdf.save();
}
