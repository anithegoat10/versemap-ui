import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://versemap-ui.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin-triage', '/api/'] },
    sitemap: new URL('/sitemap.xml', SITE).href,
  };
}
