// Markmix Digital (the company) has its own website. lordbismark.me is personal: anything a client
// hires or uses (services, the free tools, quotes) lives on the Markmix site, and this site links to it.
// Change PUBLIC_MARKMIX_URL in Vercel when Markmix gets its own domain.
export const MARKMIX_URL = ((import.meta.env.PUBLIC_MARKMIX_URL as string | undefined) || 'https://markmix-digital.vercel.app').replace(/\/$/, '');
export const markmix = (path = '/') => `${MARKMIX_URL}${path === '/' ? '' : path}`;
