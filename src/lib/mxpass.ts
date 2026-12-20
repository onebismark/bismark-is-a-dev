// MXPass (onebismark/onebismark-mxpass): the newest release on GitHub, cached so the apps' daily update
// checks never hit GitHub's rate limit.
export const MXPASS_REPO = 'onebismark/onebismark-mxpass';
export const MXPASS_PLATFORMS = ['web', 'android', 'windows'] as const;
export type MxPlatform = (typeof MXPASS_PLATFORMS)[number];

export interface MxRelease {
  version: string; url: string; published: string; notes: string;
  files: { android?: string; windowsSetup?: string; windowsTauri?: string; windowsMsi?: string; windowsPortable?: string; windowsZip?: string };
}

let cached: { at: number; rel: MxRelease } | null = null;

export const isVersion = (v: string) => /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v);

export async function latestMxpass(): Promise<MxRelease | null> {
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.rel;
  try {
    const token = import.meta.env.GITHUB_TOKEN as string | undefined;
    const res = await fetch(`https://api.github.com/repos/${MXPASS_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'lordbismark.me', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return cached?.rel ?? null;
    const r = (await res.json()) as { tag_name: string; html_url: string; published_at: string; body?: string; assets: { name: string; browser_download_url: string }[] };
    const version = String(r.tag_name || '').replace(/^v/, '');
    if (!isVersion(version)) return cached?.rel ?? null;
    const find = (re: RegExp) => r.assets.find((a) => re.test(a.name))?.browser_download_url;
    const rel: MxRelease = {
      version, url: r.html_url, published: r.published_at,
      notes: String(r.body || '').split('<!-- build -->')[0].trim().slice(0, 4000),
      files: {
        android: find(/\.apk$/i),
        windowsSetup: find(/^MXPass-Setup-.*\.exe$/i),
        windowsTauri: find(/^MXPass_.*_x64-setup\.exe$/i),
        windowsMsi: find(/\.msi$/i),
        windowsPortable: find(/^MXPass-Portable-.*\.exe$/i),
        windowsZip: find(/-win-x64\.zip$/i),
      },
    };
    cached = { at: Date.now(), rel };
    return rel;
  } catch {
    return cached?.rel ?? null;
  }
}

/** The MXPass apps run on other addresses (the Markmix site, the Windows and Android apps), so these answer any origin. No cookies are used. */
export const MX_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
export const mxReply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...MX_CORS } });
