import { NextResponse } from 'next/server';
import { getItems, getPlanId, getRun, TERMINAL } from '@/lib/apify';
import { normalize } from '@/lib/normalize';
import { PROVIDERS } from '@/lib/providers';
import { serverConfig } from '@/lib/server-config';
import type { RunStatusResponse } from '@/lib/types';

const FAILURE_TEXT: Record<string, string> = {
  FAILED: 'The scraper failed. The post may be private, deleted, or temporarily blocked.',
  'TIMED-OUT': 'The scraper ran out of time before collecting every comment.',
  ABORTED: 'The run was stopped before it finished.',
};

/** Poll a run. Once it succeeds, return the normalised comments. */
export async function GET(req: Request, ctx: { params: Promise<{ runId: string }> }) {
  const { runId } = await ctx.params;
  const providerKey = new URL(req.url).searchParams.get('provider') ?? '';
  const provider = PROVIDERS[providerKey];
  const { token } = serverConfig();

  if (!token) return NextResponse.json({ error: 'APIFY_TOKEN is not set.' }, { status: 503 });
  if (!/^[A-Za-z0-9]{8,32}$/.test(runId) || !provider) {
    return NextResponse.json({ error: 'Unknown run.' }, { status: 400 });
  }

  try {
    const run = await getRun(token, runId);
    const base = {
      status: run.status,
      done: TERMINAL.has(run.status),
      costUsd: typeof run.usageTotalUsd === 'number' ? run.usageTotalUsd : null,
    };
    if (run.status !== 'SUCCEEDED') {
      const error = base.done ? (FAILURE_TEXT[run.status] ?? `Run ended with status ${run.status}.`) : undefined;
      return NextResponse.json({ ...base, error } satisfies RunStatusResponse);
    }
    const { comments, stats } = normalize(await getItems(token, run.defaultDatasetId), provider.fields);
    if (comments.length === 0) {
      return NextResponse.json({
        ...base,
        error: 'The scraper finished but returned no comments. Check that the post is public and has comments.',
      } satisfies RunStatusResponse);
    }
    const warning =
      (await getPlanId(token)) === 'FREE'
        ? 'The Apify account is on the free plan, which caps how many comments scrapers return and may skip replies. This list is probably incomplete, so don’t use it for a real draw until the account is upgraded.'
        : undefined;
    return NextResponse.json({ ...base, comments, stats, warning } satisfies RunStatusResponse);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
