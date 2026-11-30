import type { Platform } from './types';

export interface ProviderFields {
  id: string;
  username: string;
  text: string;
  timestamp?: string;
  /** Array of replies nested inside a parent comment. */
  nestedReplies?: string;
  /** Marks an item that is an error record rather than a comment. */
  error?: string;
  /** Truthy when the item is itself a reply (flat providers). */
  isReply?: string;
}

export interface Provider {
  platform: Platform;
  actor: string;
  /** Use "{{url}}" and "{{limit}}" as placeholders. */
  input: Record<string, unknown>;
  fields: ProviderFields;
}

/**
 * Same actors as scripts/provider-test/config.example.json. When the
 * completeness test picks a winner, set INSTAGRAM_PROVIDER / TIKTOK_PROVIDER.
 */
export const PROVIDERS: Record<string, Provider> = {
  'apify-official-ig': {
    platform: 'instagram',
    actor: 'apify/instagram-comment-scraper',
    input: { directUrls: ['{{url}}'], resultsLimit: '{{limit}}', includeNestedComments: true },
    fields: { id: 'id', username: 'ownerUsername', text: 'text', timestamp: 'timestamp', nestedReplies: 'replies' },
  },
  'apidojo-ig-api': {
    platform: 'instagram',
    actor: 'apidojo/instagram-comments-scraper-api',
    input: { startUrls: ['{{url}}'], fetchReplies: true, maxItems: '{{limit}}' },
    fields: { id: 'id', username: 'user.username', text: 'message', timestamp: 'createdAt' },
  },
  'memo23-ig': {
    platform: 'instagram',
    actor: 'memo23/apify-instagram-comments-scraper',
    input: { startUrls: ['{{url}}'], maxItems: '{{limit}}', commentsSortOrder: 'recent', includeReplies: true },
    fields: { id: 'pk', username: 'user.username', text: 'text', timestamp: 'created_at' },
  },
  'clappi-ig': {
    platform: 'instagram',
    actor: 'clappi/instagram-comments-scraper',
    input: { postUrls: ['{{url}}'], maxCommentsPerPost: '{{limit}}' },
    fields: { id: 'id', username: 'author.username', text: 'text' },
  },
  'clockworks-tiktok': {
    platform: 'tiktok',
    actor: 'clockworks/tiktok-comments-scraper',
    input: {
      postURLs: ['{{url}}'],
      commentsPerPost: '{{limit}}',
      topLevelCommentsPerPost: '{{limit}}',
      maxRepliesPerComment: 100,
    },
    fields: { id: 'cid', username: 'uniqueId', text: 'text', timestamp: 'createTimeISO', error: 'errorCode', isReply: 'repliesToId' },
  },
  'apidojo-tiktok': {
    platform: 'tiktok',
    actor: 'apidojo/tiktok-comments-scraper',
    input: { postURLs: ['{{url}}'], maxCommentsPerPost: '{{limit}}', includeReplies: true, maxItems: '{{limit}}' },
    fields: { id: 'id', username: 'user.username', text: 'text' },
  },
  'novi-tiktok': {
    platform: 'tiktok',
    actor: 'novi/tiktok-comment-api',
    input: { url: '{{url}}', region: 'US', limit: '{{limit}}', shouldScrapeReplies: true },
    fields: { id: 'cid', username: 'user.unique_id', text: 'text' },
  },
};

const DEFAULTS: Record<Platform, string> = {
  instagram: 'apify-official-ig',
  tiktok: 'clockworks-tiktok',
};

/** The provider key configured for a platform, from env or the default. */
export function providerFor(platform: Platform, env: Record<string, string | undefined> = process.env): string {
  const override = platform === 'instagram' ? env.INSTAGRAM_PROVIDER : env.TIKTOK_PROVIDER;
  const key = override?.trim() || DEFAULTS[platform];
  const provider = PROVIDERS[key];
  if (!provider) throw new Error(`Unknown provider "${key}" configured for ${platform}.`);
  if (provider.platform !== platform) throw new Error(`Provider "${key}" is for ${provider.platform}, not ${platform}.`);
  return key;
}

// Instagram links come as /p/ID/ or, newer, /username/p/ID/ (also reel, tv).
const INSTAGRAM_POST = /^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/;

/**
 * The form of a post URL to hand to a scraper: Instagram links are reduced to
 * https://www.instagram.com/<kind>/<id>/ with tracking params dropped. Other
 * links are returned trimmed.
 */
export function canonicalPostUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    if (url.hostname.replace(/^www\.|^m\./, '') === 'instagram.com') {
      const m = url.pathname.match(INSTAGRAM_POST);
      if (m) return `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/`;
    }
  } catch {}
  return trimmed;
}

/** Work out the platform from a post URL, or return null if it is not a supported post link. */
export function detectPlatform(raw: string): Platform | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^www\.|^m\./, '');
  if (host === 'instagram.com' && INSTAGRAM_POST.test(url.pathname)) return 'instagram';
  if (host === 'tiktok.com' && /^\/@[\w.-]+\/(video|photo)\/\d+/.test(url.pathname)) return 'tiktok';
  if (host === 'vm.tiktok.com' || host === 'vt.tiktok.com') return 'tiktok';
  return null;
}
