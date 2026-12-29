// Which cloud services MXPass can sign in to right now (the ones whose app keys are set on this server).
import type { APIRoute } from 'astro';
import { available, pickerConf } from '../../../../lib/mxpass-oauth';
import { MX_CORS, mxReply } from '../../../../lib/mxpass';

export const prerender = false;
export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: MX_CORS });
export const GET: APIRoute = () => mxReply({ providers: available(), gdrivePicker: !!pickerConf() });
