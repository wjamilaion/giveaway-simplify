import 'server-only';

function num(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function serverConfig() {
  return {
    token: process.env.APIFY_TOKEN?.trim() || null,
    maxChargeUsd: num(process.env.APIFY_MAX_CHARGE_USD, 15),
    timeoutSecs: num(process.env.APIFY_TIMEOUT_SECS, 1800),
    maxComments: num(process.env.APIFY_MAX_COMMENTS, 50000),
    /** Paid fetches one visitor (by IP) may start per hour. */
    fetchesPerHour: num(process.env.FETCHES_PER_HOUR, 5),
    /** Operator-facing details (setup hints, run cost, raw errors) are only shown in development. */
    isDev: process.env.NODE_ENV === 'development',
  };
}
