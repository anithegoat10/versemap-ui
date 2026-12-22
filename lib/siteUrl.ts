/** The live site, without a slash at the end. Printed codes and search engines need it even when the page runs elsewhere. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://versemap-ui.vercel.app').replace(/\/$/, '');
