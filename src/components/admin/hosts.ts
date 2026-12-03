// The dashboard can live at lordbismark.me/dashboard or on its own subdomain (ctrl.lordbismark.me).
// Each section has a real address: ctrl.lordbismark.me/posts, or lordbismark.me/dashboard/posts.
import { SECTION_IDS } from './sections';

const SITE = (import.meta.env.SITE as string | undefined)?.replace(/\/$/, '') || 'https://lordbismark.me';

/** True when the dashboard is being served from its own subdomain. */
export const onOwnHost = () => typeof location !== 'undefined' && !/^\/dashboard(\/|$)/.test(location.pathname);

/** Path prefix of the dashboard on this host: "" on the subdomain, "/dashboard" otherwise. */
export const dashboardBase = () => (onOwnHost() ? '' : '/dashboard');

/** Where the dashboard lives on this host: "/" on the subdomain, "/dashboard" otherwise. */
export const dashboardPath = () => dashboardBase() || '/';

/** Address of one section, e.g. "/posts" or "/dashboard/posts". */
export const sectionPath = (section: string) => `${dashboardBase()}/${section}`;

/** Full address for email links (password reset, email change): dashboardUrl('/account'). */
export const dashboardUrl = (path = '') => `${location.origin}${path ? dashboardBase() + path : dashboardPath()}`;

/** The section in the address bar (also understands old "#posts" links). */
export function sectionFromUrl(): string | null {
  const rest = location.pathname.slice(dashboardBase().length).replace(/^\/+|\/+$/g, '').split('/')[0];
  if ((SECTION_IDS as readonly string[]).includes(rest)) return rest;
  const h = location.hash.slice(1);
  if (/^[a-z_]+$/.test(h) && (SECTION_IDS as readonly string[]).includes(h)) return h;
  return null;
}

/** A link to the public website. On the subdomain, paths like "/projects" are dashboard sections, so point at the main site. */
export const siteUrl = (path = '/') => (onOwnHost() ? `${SITE}${path}` : path);
