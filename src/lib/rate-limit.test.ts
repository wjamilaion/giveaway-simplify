import { describe, expect, it } from 'vitest';
import { clientIp, createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
  it('allows up to the limit per key, then blocks until the window resets', () => {
    let t = 0;
    const check = createRateLimiter(2, 1000, () => t);
    expect(check('a').ok).toBe(true);
    expect(check('a').ok).toBe(true);
    expect(check('a')).toEqual({ ok: false, retryAfterSecs: 1 });
    expect(check('b').ok).toBe(true);
    t = 1000;
    expect(check('a').ok).toBe(true);
  });
});

describe('clientIp', () => {
  it('takes the first x-forwarded-for address', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } });
    expect(clientIp(req)).toBe('1.2.3.4');
  });
  it('falls back to x-real-ip, then unknown', () => {
    expect(clientIp(new Request('http://x', { headers: { 'x-real-ip': '5.6.7.8' } }))).toBe('5.6.7.8');
    expect(clientIp(new Request('http://x'))).toBe('unknown');
  });
});
