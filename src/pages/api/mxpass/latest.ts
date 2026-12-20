// lordbismark.me/api/mxpass/latest?platform=android&v=1.6.2&count=1&new=0
//
// The MXPass apps ask this (only when "Check for updates" is on) to learn the newest version.
// It also keeps an anonymous tally for the dashboard: with count=1 (sent once a day per install) the day's
// counter for that platform + version goes up by one, and new=1 (sent once, the first time) counts an install.
// Nothing else is read or kept: no IP address, no device ID, no cookies.
import type { APIRoute } from 'astro';
import { serviceClient } from '../../../lib/supabase';
import { rateLimited } from '../../../lib/api';
import { latestMxpass, isVersion, MXPASS_PLATFORMS, MX_CORS, mxReply, type MxPlatform } from '../../../lib/mxpass';

export const prerender = false;

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: MX_CORS });

export const GET: APIRoute = async ({ url, request }) => {
  const platform = url.searchParams.get('platform') as MxPlatform;
  const version = url.searchParams.get('v') || '';
  if (url.searchParams.get('count') === '1' && MXPASS_PLATFORMS.includes(platform) && isVersion(version) && !rateLimited(request, 'mxpass-count', 30, 60 * 60_000)) {
    const db = serviceClient();
    if (db) {
      const { error } = await db.rpc('mxpass_count', { p_platform: platform, p_version: version, p_new: url.searchParams.get('new') === '1' });
      if (error) console.error('[mxpass] count', error.message);
    }
  }
  const rel = await latestMxpass();
  if (!rel) return mxReply({ error: 'Release information is not available right now.' }, 503);
  return mxReply(rel);
};
