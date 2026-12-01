/**
 * Fixed-window rate limiter kept in memory. It protects a single server
 * instance; on a multi-instance or serverless deploy each instance keeps its
 * own counts, so put a shared limiter (edge/WAF rule or Redis) in front too.
 */
export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return function check(key: string): { ok: true } | { ok: false; retryAfterSecs: number } {
    const t = now();
    if (hits.size > 10_000) {
      for (const [k, v] of hits) if (v.resetAt <= t) hits.delete(k);
    }
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= t) {
      hits.set(key, { count: 1, resetAt: t + windowMs });
      return { ok: true };
    }
    if (entry.count >= limit) return { ok: false, retryAfterSecs: Math.ceil((entry.resetAt - t) / 1000) };
    entry.count++;
    return { ok: true };
  };
}

/** Best-effort client IP from the proxy headers most hosts set. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}
