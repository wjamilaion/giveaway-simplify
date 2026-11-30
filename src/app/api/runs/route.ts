import { NextResponse } from 'next/server';
import { ApifyError, startRun } from '@/lib/apify';
import { fillTemplate } from '@/lib/normalize';
import { canonicalPostUrl, detectPlatform, providerFor, PROVIDERS } from '@/lib/providers';
import { serverConfig } from '@/lib/server-config';
import type { StartRunResponse } from '@/lib/types';

/** Start an Apify run that fetches every comment on the given post. */
export async function POST(req: Request) {
  const { token, maxChargeUsd, timeoutSecs, maxComments } = serverConfig();
  if (!token) {
    return NextResponse.json({ error: 'APIFY_TOKEN is not set on the server. Use demo data or add the token to .env.local.' }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
  const url = typeof body?.url === 'string' ? body.url.trim() : '';
  const platform = detectPlatform(url);
  if (!platform) {
    return NextResponse.json({ error: 'Paste a link to a public Instagram post or reel, or a TikTok video.' }, { status: 400 });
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
    const status = err instanceof ApifyError && err.status < 500 ? 502 : 500;
    return NextResponse.json({ error: (err as Error).message }, { status });
  }
}
