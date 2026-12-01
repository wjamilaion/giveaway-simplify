const API = 'https://api.apify.com/v2';

export const TERMINAL = new Set(['SUCCEEDED', 'FAILED', 'TIMED-OUT', 'ABORTED']);

export interface ApifyRun {
  id: string;
  actId: string;
  status: string;
  statusMessage?: string;
  defaultDatasetId: string;
  usageTotalUsd?: number;
}

export class ApifyError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function api(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) {
    const body = await res.text();
    let message = body.slice(0, 300);
    try {
      message = JSON.parse(body)?.error?.message ?? message;
    } catch {}
    throw new ApifyError(`Apify ${res.status}: ${message}`, res.status);
  }
  return res;
}

export async function startRun(
  token: string,
  actor: string,
  input: unknown,
  opts: { maxChargeUsd?: number; timeoutSecs?: number } = {},
): Promise<ApifyRun> {
  const params = new URLSearchParams();
  if (opts.maxChargeUsd) params.set('maxTotalChargeUsd', String(opts.maxChargeUsd));
  if (opts.timeoutSecs) params.set('timeout', String(opts.timeoutSecs));
  const res = await api(token, `/acts/${actor.replace('/', '~')}/runs?${params}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return (await res.json()).data;
}

export async function getRun(token: string, runId: string): Promise<ApifyRun> {
  const res = await api(token, `/actor-runs/${encodeURIComponent(runId)}`);
  return (await res.json()).data;
}

export async function getItems(token: string, datasetId: string): Promise<unknown[]> {
  const items: unknown[] = [];
  const limit = 1000;
  for (let offset = 0; ; offset += limit) {
    const res = await api(token, `/datasets/${encodeURIComponent(datasetId)}/items?format=json&clean=true&offset=${offset}&limit=${limit}`);
    const page = (await res.json()) as unknown[];
    items.push(...page);
    if (page.length < limit) break;
  }
  return items;
}

let planCache: { token: string; plan: string | null; at: number } | null = null;

/** The account's plan id (for example "FREE"), cached for 10 minutes. Null if it can't be read. */
export async function getPlanId(token: string): Promise<string | null> {
  if (planCache && planCache.token === token && Date.now() - planCache.at < 600_000) return planCache.plan;
  let plan: string | null = null;
  try {
    const res = await api(token, '/users/me');
    plan = (await res.json())?.data?.plan?.id ?? null;
  } catch {}
  planCache = { token, plan, at: Date.now() };
  return plan;
}

/** Stop a run so it doesn't keep spending after the visitor cancels. */
export async function abortRun(token: string, runId: string): Promise<void> {
  await api(token, `/actor-runs/${encodeURIComponent(runId)}/abort`, { method: 'POST' });
}

/** Text a visitor can see for a failed Apify call. Details stay in the server log unless `isDev`. */
export function publicError(err: unknown, isDev: boolean): string {
  if (isDev) return (err as Error)?.message ?? String(err);
  if (err instanceof ApifyError && (err.status === 401 || err.status === 402 || err.status === 403)) {
    return 'Fetching comments is unavailable right now. Please try again later.';
  }
  return 'Something went wrong while fetching comments. Please try again in a moment.';
}
