import { describe, expect, it } from 'vitest';
import { fillTemplate, normalize } from './normalize';
import { canonicalPostUrl, detectPlatform, providerFor, PROVIDERS } from './providers';

describe('normalize', () => {
  it('flattens nested replies and drops duplicates (official Instagram shape)', () => {
    const items = [
      { id: 1, ownerUsername: 'ann', text: 'hi', timestamp: '2026-01-01T00:00:00Z', replies: [{ id: 2, ownerUsername: 'bob', text: 'yo' }] },
      { id: 1, ownerUsername: 'ann', text: 'hi' },
    ];
    const { comments, stats } = normalize(items, PROVIDERS['apify-official-ig'].fields);
    expect(comments).toEqual([
      { id: '1', username: 'ann', text: 'hi', isReply: false, timestamp: '2026-01-01T00:00:00.000Z' },
      { id: '2', username: 'bob', text: 'yo', isReply: true, timestamp: undefined },
    ]);
    expect(stats).toEqual({ rawItems: 2, errorItems: 0, duplicates: 1 });
  });

  it('skips error items and marks flat replies (clockworks TikTok shape)', () => {
    const items = [
      { errorCode: 'NOT_FOUND' },
      { cid: 'a', uniqueId: 'ann', text: 'x', createTimeISO: '2026-01-01T00:00:00.000Z' },
      { cid: 'b', uniqueId: 'bob', text: 'y', repliesToId: 'a' },
    ];
    const { comments, stats } = normalize(items, PROVIDERS['clockworks-tiktok'].fields);
    expect(comments.map((c) => [c.id, c.isReply])).toEqual([['a', false], ['b', true]]);
    expect(stats.errorItems).toBe(1);
  });
});

describe('fillTemplate', () => {
  it('fills url and numeric limit', () => {
    expect(fillTemplate({ u: ['{{url}}'], n: '{{limit}}', k: 3 }, { url: 'U', limit: 5 })).toEqual({ u: ['U'], n: 5, k: 3 });
  });
});

describe('detectPlatform', () => {
  it.each([
    ['https://www.instagram.com/p/Cx1-ab_/', 'instagram'],
    ['https://instagram.com/reel/abc123/?igsh=x', 'instagram'],
    ['https://www.instagram.com/nasa/p/Df-NlR0PjmN/', 'instagram'],
    ['https://www.instagram.com/astro_anil/reel/DgNWTVJhPJX/', 'instagram'],
    ['https://www.tiktok.com/@some.user/video/7301234567890123456', 'tiktok'],
    ['https://vm.tiktok.com/ZMabc/', 'tiktok'],
    ['https://www.instagram.com/someprofile/', null],
    ['https://example.com/p/abc', null],
    ['not a url', null],
  ])('%s -> %s', (url, expected) => {
    expect(detectPlatform(url)).toBe(expected);
  });
});

describe('canonicalPostUrl', () => {
  it.each([
    ['https://www.instagram.com/nasa/p/Df-NlR0PjmN/?img_index=1', 'https://www.instagram.com/p/Df-NlR0PjmN/'],
    ['https://instagram.com/reels/abc123', 'https://www.instagram.com/reel/abc123/'],
    ['  https://www.tiktok.com/@a/video/1  ', 'https://www.tiktok.com/@a/video/1'],
  ])('%s -> %s', (url, expected) => {
    expect(canonicalPostUrl(url)).toBe(expected);
  });
});

describe('providerFor', () => {
  it('uses defaults and validates overrides', () => {
    expect(providerFor('instagram', {})).toBe('apify-official-ig');
    expect(providerFor('tiktok', { TIKTOK_PROVIDER: 'novi-tiktok' })).toBe('novi-tiktok');
    expect(() => providerFor('tiktok', { TIKTOK_PROVIDER: 'memo23-ig' })).toThrow(/is for instagram/);
    expect(() => providerFor('instagram', { INSTAGRAM_PROVIDER: 'nope' })).toThrow(/Unknown/);
  });
});
