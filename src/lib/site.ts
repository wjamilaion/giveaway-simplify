const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();

if (!configured && process.env.NODE_ENV === 'production') {
  console.warn('[site] NEXT_PUBLIC_SITE_URL is not set; canonical links, Open Graph, robots.txt and sitemap.xml will point at localhost.');
}

/** Public site URL, used for canonical links, Open Graph, robots and sitemap. */
export const SITE_URL = (configured || 'http://localhost:3000').replace(/\/+$/, '');

export const SITE_NAME = 'Giveaway Simplify';
export const SITE_DESCRIPTION =
  'Pick fair, random giveaway winners from Instagram and TikTok comments. Set entry rules, draw winners and backups, and export the results. No login needed.';
