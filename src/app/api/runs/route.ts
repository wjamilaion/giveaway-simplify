import { NextResponse } from 'next/server';
import { publicError, startRun } from '@/lib/apify';
import { fillTemplate } from '@/lib/normalize';
import { canonicalPostUrl, detectPlatform, providerFor, PROVIDERS } from '@/lib/providers';
import { clientIp, createRateLimiter } from '@/lib/rate-limit';
import { serverConfig } from '@/lib/server-config';
import type { StartRunResponse } from '@/lib/types';

const limiter = createRateLimiter(serverConfig().fetchesPerHour, 60 * 60 * 1000);

/** Start an Apify run that fetches every comment on the given post. */
export async function POST(req: Request) {
  const { token, maxChargeUsd, timeoutSecs, maxComments, isDev } = serverConfig();
  if (!token) {
    const error = isDev
      ? 'APIFY_TOKEN is not set on the server. Use demo data or add the token to .env.local.'
      : 'Fetching comments is unavailable right now. Please try again later.';
    return NextResponse.json({ error }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
  const url = typeof body?.url === 'string' ? body.url.trim() : '';
  const platform = url.length <= 500 ? detectPlatform(url) : null;
  if (!platform) {
    return NextResponse.json({ error: 'Paste a link to a public Instagram post or reel, or a TikTok video.' }, { status: 400 });
  }

  const limit = limiter(clientIp(req));
  if (!limit.ok) {
    const mins = Math.ceil(limit.retryAfterSecs / 60);
    return NextResponse.json(
      { error: `You’ve fetched several posts in a short time. Please try again in ${mins} minute${mins === 1 ? '' : 's'}.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSecs) } },
    );
  }

  try {
    const provider = providerFor(platform);
    const { actor, input } = PROVIDERS[provider];
    const run = await startRun(token, actor, fillTemplate(input, { url: canonicalPostUrl(url), limit: maxComments }), {
      maxChargeUsd,
      timeoutSecs,
    });
    return NextResponse.json({ runId: run.id, provider, platform } satisfies StartRunResponse);
  } catch (err) {
    console.error('[api/runs] start failed', err);
    return NextResponse.json({ error: publicError(err, isDev) }, { status: 502 });
  }
}
