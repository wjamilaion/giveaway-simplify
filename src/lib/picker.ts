import type { Comment } from './types';

export interface Filters {
  /** Each account gets one entry no matter how many times it commented. */
  oneEntryPerUser: boolean;
  includeReplies: boolean;
  /** Distinct accounts that must be @mentioned in the comment. */
  minMentions: number;
  /** Words or #hashtags every qualifying comment must contain (case-insensitive). */
  requiredTerms: string[];
  /** Accounts that can never win, such as the host or staff. */
  excludedUsers: string[];
  /** Ignore comments posted after this ISO time (comments without a time are kept). */
  deadline?: string;
}

export const DEFAULT_FILTERS: Filters = {
  oneEntryPerUser: true,
  includeReplies: false,
  minMentions: 0,
  requiredTerms: [],
  excludedUsers: [],
};

const MENTION = /@([\w.]+)/g;

export function mentionsIn(text: string, author: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(MENTION)) {
    const name = m[1].replace(/\.+$/, '').toLowerCase();
    if (name && name !== author.toLowerCase()) found.add(name);
  }
  return [...found];
}

/** Split a comma, space or newline separated list, dropping blanks and leading @. */
export function parseList(input: string): string[] {
  return input
    .split(/[\s,]+/)
    .map((s) => s.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);
}

export interface EntryPool {
  entries: Comment[];
  rejected: { replies: number; mentions: number; terms: number; excluded: number; late: number; repeat: number };
}

/** Apply the filters and return the entries eligible to win. */
export function buildPool(comments: Comment[], filters: Filters): EntryPool {
  const excluded = new Set(filters.excludedUsers.map((u) => u.replace(/^@/, '').toLowerCase()));
  const terms = filters.requiredTerms.map((t) => t.toLowerCase()).filter(Boolean);
  const deadline = filters.deadline ? new Date(filters.deadline).getTime() : null;
  const rejected = { replies: 0, mentions: 0, terms: 0, excluded: 0, late: 0, repeat: 0 };
  const users = new Set<string>();
  const entries: Comment[] = [];

  // Earliest comment first, so "one entry per user" keeps the first qualifying one.
  const ordered = [...comments].sort((a, b) =>
    (a.timestamp ?? '').localeCompare(b.timestamp ?? ''),
  );

  for (const c of ordered) {
    const user = c.username.toLowerCase();
    if (c.isReply && !filters.includeReplies) { rejected.replies += 1; continue; }
    if (excluded.has(user)) { rejected.excluded += 1; continue; }
    if (deadline != null && c.timestamp && new Date(c.timestamp).getTime() > deadline) { rejected.late += 1; continue; }
    if (filters.minMentions > 0 && mentionsIn(c.text, c.username).length < filters.minMentions) { rejected.mentions += 1; continue; }
    const text = c.text.toLowerCase();
    if (terms.some((t) => !text.includes(t))) { rejected.terms += 1; continue; }
    if (filters.oneEntryPerUser) {
      if (users.has(user)) { rejected.repeat += 1; continue; }
      users.add(user);
    }
    entries.push(c);
  }
  return { entries, rejected };
}

/** Uniform random integer in [0, max) from the Web Crypto API, without modulo bias. */
export function secureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 2 ** 32) throw new RangeError(`bad max ${max}`);
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

/**
 * Draw `count` entries without replacement. A user never wins twice, even when
 * the pool allows several entries per user. `skipUsers` excludes accounts that
 * were already drawn (used for rerolls).
 */
export function drawWinners(
  pool: Comment[],
  count: number,
  skipUsers: Iterable<string> = [],
  random: (max: number) => number = secureRandomInt,
): Comment[] {
  const taken = new Set([...skipUsers].map((u) => u.toLowerCase()));
  const candidates = pool.filter((c) => !taken.has(c.username.toLowerCase()));
  const winners: Comment[] = [];
  while (winners.length < count && candidates.length > 0) {
    const i = random(candidates.length);
    const winner = candidates[i];
    winners.push(winner);
    const user = winner.username.toLowerCase();
    taken.add(user);
    for (let j = candidates.length - 1; j >= 0; j--) {
      if (candidates[j].username.toLowerCase() === user) candidates.splice(j, 1);
    }
  }
  return winners;
}
