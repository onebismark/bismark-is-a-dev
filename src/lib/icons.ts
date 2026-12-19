// Favicon and app icons, drawn from the letters and colours set in the dashboard.
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import syne800 from '@fontsource/syne/files/syne-latin-800-normal.woff?inline';
import { getContent } from './content';

const font = Buffer.from(syne800.slice(syne800.indexOf(',') + 1), 'base64');
const hex = (v: string, fallback: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : fallback);

export interface IconLook { text: string; bg: string; accent: string; image: string }

export async function iconLook(): Promise<IconLook> {
  const { site, theme } = await getContent();
  let text = (site.iconText || `${site.brandFirst?.[0] ?? ''}${site.brandSecond?.[0] ?? ''}` || 'L').trim().slice(0, 3);
  let image = /^https:\/\//.test(site.faviconUrl || '') ? site.faviconUrl : '';
  // "Same as the logo": use the badge image, or the badge letters (symbols like ★ aren't in the icon font,
  // so those keep the favicon letters).
  if (site.faviconMatchLogo) {
    const badgeImg = (site.brandMarkImage || '').trim();
    const badgeText = (site.brandMarkText || '').trim();
    if (/^https:\/\//.test(badgeImg)) image = badgeImg;
    else { image = ''; if (/^[A-Za-z0-9&]{1,3}$/.test(badgeText)) text = badgeText; }
  }
  return { text, bg: hex(theme.dark.bg, '#09090e'), accent: hex(theme.dark.accent, '#cfaa5a'), image };
}

/**
 * Square icon as SVG (letters become shapes, so no font is needed to show it).
 * maskable: full-bleed background with the letters inside Android's safe zone.
 */
export async function iconSvg(look: IconLook, size = 512, maskable = false): Promise<string> {
  const n = look.text.length;
  // Syne is a wide face: keep the letters well inside the square (and inside Android's safe zone when maskable).
  const fontSize = Math.round(size * (maskable ? 0.78 : 1) * (n >= 3 ? 0.27 : n === 2 ? 0.38 : 0.6));
  return satori(
    {
      type: 'div',
      props: {
        style: {
          width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: look.bg, borderRadius: maskable ? 0 : Math.round(size * 0.22),
          color: look.accent, fontFamily: 'Syne', fontSize, letterSpacing: Math.round(-fontSize * 0.06), lineHeight: 1,
        },
        children: look.text,
      },
    } as any,
    { width: size, height: size, fonts: [{ name: 'Syne', data: font, weight: 800, style: 'normal' }] },
  );
}

export const svgToPng = (svg: string, size: number) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();

/** Pack PNG images into a .ico file (modern browsers and Windows accept PNG inside ICO). */
export function pngsToIco(images: { size: number; png: Uint8Array }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const o = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, o); header.writeUInt8(size >= 256 ? 0 : size, o + 1);
    header.writeUInt8(0, o + 2); header.writeUInt8(0, o + 3);
    header.writeUInt16LE(1, o + 4); header.writeUInt16LE(32, o + 6);
    header.writeUInt32LE(png.length, o + 8); header.writeUInt32LE(offset, o + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((i) => Buffer.from(i.png))]);
}

/** Icons change rarely: let browsers keep them a day and the edge refresh them in the background. */
export const iconHeaders = (type: string) => ({
  'Content-Type': type,
  'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
});

/** The uploaded icon image (PNG/JPEG/WebP/GIF, up to 3 MB) as raw bytes, or null. */
async function imageBytes(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url);
    const type = (res.headers.get('content-type') || '').split(';')[0];
    if (!res.ok || !/^image\/(png|jpeg|webp|gif)$/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 3_000_000 ? null : buf;
  } catch {
    return null;
  }
}

/**
 * The image cropped to a square around its most interesting part (a face, usually) and saved as PNG,
 * so any photo works: portrait or landscape, WebP or JPEG.
 */
async function squarePng(url: string, size: number): Promise<Buffer | null> {
  const buf = await imageBytes(url);
  if (!buf) return null;
  try {
    const { default: sharp } = await import('sharp');
    return await sharp(buf).rotate().resize(size, size, { fit: 'cover', position: 'attention' }).png().toBuffer();
  } catch {
    return null;
  }
}

/** round: a circle (browser tabs). Otherwise a full square, which phones and Android shape themselves. */
const photoSvg = (png: Buffer, size: number, round: boolean) => {
  const href = `data:image/png;base64,${png.toString('base64')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    (round ? `<defs><clipPath id="c"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></clipPath></defs>` : '') +
    `<image href="${href}" width="${size}" height="${size}"${round ? ' clip-path="url(#c)"' : ''}/></svg>`;
};

/** The icon as SVG text: the uploaded image if there is one (as a circle), otherwise the letters. */
export async function iconAsSvg(size = 512, maskable = false): Promise<string> {
  const look = await iconLook();
  if (look.image) {
    const png = await squarePng(look.image, Math.max(size, 128));
    if (png) return photoSvg(png, size, !maskable);
  }
  return iconSvg(look, size, maskable);
}

/**
 * The icon as PNG at a given size. round = a circle with see-through corners (favicon.ico);
 * app icons stay square so phones can shape them.
 */
export async function iconAsPng(size: number, maskable = false, round = false): Promise<Buffer> {
  const look = await iconLook();
  if (look.image) {
    const png = await squarePng(look.image, size);
    if (png) {
      if (!round) return png;
      try { return Buffer.from(svgToPng(photoSvg(png, size, true), size)); } catch { return png; }
    }
  }
  return Buffer.from(svgToPng(await iconSvg(look, size, maskable), size));
}
