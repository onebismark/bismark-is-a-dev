// The dashboard can live at lordbismark.me/dashboard or on its own subdomain (ctrl.lordbismark.me).

const SITE = (import.meta.env.SITE as string | undefined)?.replace(/\/$/, '') || 'https://lordbismark.me';

/** True when the dashboard is being served from its own subdomain (its address is "/"). */
export const onOwnHost = () => typeof location !== 'undefined' && !location.pathname.startsWith('/dashboard');

/** Where the dashboard lives on this host: "/" on the subdomain, "/dashboard" otherwise. */
export const dashboardPath = () => (onOwnHost() ? '/' : '/dashboard');

/** Full address of the dashboard, for email links (password reset, email change). */
export const dashboardUrl = (hash = '') => `${location.origin}${dashboardPath()}${hash}`;

/** A link to the public website. On the subdomain, "/" is the dashboard, so point at the main site. */
export const siteUrl = (path = '/') => (onOwnHost() ? `${SITE}${path}` : path);
