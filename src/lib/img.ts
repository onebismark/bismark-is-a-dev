// Pictures uploaded in the dashboard live in Supabase Storage at full size (often 1–3 MB). On the live
// site they go through Vercel's image service, which resizes them to the size actually shown, converts
// them to AVIF/WebP and caches the result: a 168px portrait downloads ~10 KB instead of ~250 KB.
// (In local development the original file is used.)

/** Widths Vercel may produce. Must match imagesConfig.sizes in astro.config.mjs. */
export const IMAGE_WIDTHS = [64, 128, 256, 384, 480, 640, 828, 1080, 1600, 2048] as const;

const resizable = (url: string) => import.meta.env.PROD && /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//i.test(url);
const nearest = (w: number) => IMAGE_WIDTHS.find((x) => x >= w) ?? IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1];

/** The picture resized to (at least) this many pixels wide. */
export function sized(url: string, width: number, quality = 75): string {
  if (!url || !resizable(url)) return url;
  return `/_vercel/image?url=${encodeURIComponent(url)}&w=${nearest(width)}&q=${quality}`;
}

/** src + srcset for a picture shown `cssWidth` pixels wide (1x and 2x screens). */
export function responsive(url: string, cssWidth: number, quality = 75): { src: string; srcset?: string } {
  if (!url || !resizable(url)) return { src: url };
  const one = nearest(cssWidth), two = nearest(cssWidth * 2);
  return { src: sized(url, one, quality), srcset: one === two ? undefined : `${sized(url, one, quality)} 1x, ${sized(url, two, quality)} 2x` };
}

/** src + srcset (w descriptors) + sizes, for pictures whose width changes with the screen. */
export function fluid(url: string, sizes: string, widths: number[] = [384, 640, 1080, 1600], quality = 75) {
  if (!url || !resizable(url)) return { src: url };
  const list = [...new Set(widths.map(nearest))];
  return { src: sized(url, list[Math.min(1, list.length - 1)], quality), srcset: list.map((w) => `${sized(url, w, quality)} ${w}w`).join(', '), sizes };
}
