import type { Comment } from './types';

const FIRST = ['sara', 'mike', 'aisha', 'leo', 'nina', 'omar', 'zoe', 'kai', 'maya', 'ali', 'emma', 'ravi', 'lina', 'sam', 'ivy', 'noah', 'hana', 'tom', 'yara', 'ben'];
const LAST = ['.bakes', '_travels', '.fit', '_official', 'xo', '.daily', '_art', '99', '.eats', '_studio', '', '.home', '_reads', '.music'];
const LINES = [
  'I need this so bad 😍',
  'Entering! #giveaway',
  'Love your page, fingers crossed 🤞',
  'This would make my week',
  'Done all the steps! #giveaway',
  'Wow amazing prize',
  'Pick me please 🙏',
  'Followed and shared ✨',
  'Count me in!',
  'Been following for years, love this',
];

/** Small seeded PRNG so the demo post looks the same on every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sample comments for trying the picker without an Apify token. */
export function demoComments(count = 1200, seed = 7): Comment[] {
  const rnd = mulberry32(seed);
  const pickOne = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const users = Array.from({ length: Math.ceil(count * 0.7) }, (_, i) => `${pickOne(FIRST)}${pickOne(LAST)}${i % 7 === 0 ? i : ''}`);
  const start = Date.UTC(2026, 10, 20, 15);
  const out: Comment[] = [];
  for (let i = 0; i < count; i++) {
    const username = pickOne(users);
    const tagCount = Math.floor(rnd() * 4);
    const tags = Array.from({ length: tagCount }, () => `@${pickOne(users)}`).join(' ');
    out.push({
      id: `demo-${i}`,
      username,
      text: [pickOne(LINES), tags].filter(Boolean).join(' '),
      isReply: rnd() < 0.12,
      timestamp: new Date(start + Math.floor(rnd() * 6 * 86400_000)).toISOString(),
    });
  }
  return out;
}
