import { describe, expect, it } from 'vitest';
import { buildPool, DEFAULT_FILTERS, drawWinners, mentionsIn, parseList, secureRandomInt } from './picker';
import type { Comment } from './types';

const c = (id: string, username: string, text = '', extra: Partial<Comment> = {}): Comment => ({
  id, username, text, isReply: false, ...extra,
});

describe('mentionsIn', () => {
  it('counts distinct mentions and ignores the author and trailing dots', () => {
    expect(mentionsIn('hi @Ann @ann @bob. @me', 'me').sort()).toEqual(['ann', 'bob']);
  });
});

describe('parseList', () => {
  it('splits on commas, spaces and newlines and strips @', () => {
    expect(parseList('@A, b\n  c,,')).toEqual(['a', 'b', 'c']);
  });
});

describe('buildPool', () => {
  const comments = [
    c('1', 'ann', 'love it @x @y', { timestamp: '2026-01-01T00:00:00Z' }),
    c('2', 'Ann', 'again @x @y', { timestamp: '2026-01-02T00:00:00Z' }),
    c('3', 'bob', 'no tags #giveaway', { timestamp: '2026-01-03T00:00:00Z' }),
    c('4', 'host', '@a @b #giveaway'),
    c('5', 'cat', 'reply @a @b', { isReply: true }),
    c('6', 'dan', 'late @a @b', { timestamp: '2026-02-01T00:00:00Z' }),
  ];

  it('keeps one entry per user, the earliest', () => {
    const { entries, rejected } = buildPool(comments, DEFAULT_FILTERS);
    expect(entries.map((e) => e.id)).toEqual(['4', '1', '3', '6']);
    expect(rejected.repeat).toBe(1);
    expect(rejected.replies).toBe(1);
  });

  it('applies mentions, terms, exclusions and deadline', () => {
    const { entries, rejected } = buildPool(comments, {
      ...DEFAULT_FILTERS,
      oneEntryPerUser: false,
      includeReplies: true,
      minMentions: 2,
      excludedUsers: ['@HOST'],
      deadline: '2026-01-15T00:00:00Z',
    });
    expect(entries.map((e) => e.id).sort()).toEqual(['1', '2', '5']);
    expect(rejected).toMatchObject({ excluded: 1, late: 1, mentions: 1 });

    const tagged = buildPool(comments, { ...DEFAULT_FILTERS, requiredTerms: ['#GIVEAWAY'] });
    expect(tagged.entries.map((e) => e.id).sort()).toEqual(['3', '4']);
  });
});

describe('drawWinners', () => {
  const pool = [c('1', 'a'), c('2', 'A'), c('3', 'b'), c('4', 'c')];

  it('never picks the same user twice', () => {
    for (let i = 0; i < 50; i++) {
      const winners = drawWinners(pool, 3);
      expect(new Set(winners.map((w) => w.username.toLowerCase())).size).toBe(3);
    }
  });

  it('stops when the pool runs out and honours skipUsers', () => {
    expect(drawWinners(pool, 10, ['b']).map((w) => w.username.toLowerCase()).sort()).toEqual(['a', 'c']);
  });

  it('uses the injected random source', () => {
    expect(drawWinners(pool, 2, [], () => 0).map((w) => w.id)).toEqual(['1', '3']);
  });
});

describe('secureRandomInt', () => {
  it('stays in range and covers every value', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const n = secureRandomInt(5);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(5);
      seen.add(n);
    }
    expect(seen.size).toBe(5);
  });
});
