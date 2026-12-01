# Giveaway Simplify

Pick fair, random giveaway winners from the comments on an Instagram post or
reel, or a TikTok video.

1. Paste a post link. The server starts an Apify run that collects every
   comment, replies included.
2. Set entry rules: one entry per person, count replies or not, minimum
   friends tagged, required words or hashtags, excluded accounts, and a
   comment deadline. The eligible count updates as you change them.
3. Draw winners and backups. The draw uses the browser's Web Crypto random
   generator, never awards the same person twice, and lets you reroll a single
   winner. Copy the results or download them as CSV.

There are no accounts yet, and nothing is stored on the server.

## Run it

Needs Node 20+.

```bash
npm install
cp .env.example .env.local   # add APIFY_TOKEN
npm run dev
```

Without `APIFY_TOKEN` the app still runs, and "Try with demo comments" walks
through the whole flow on generated data.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `APIFY_TOKEN` | – | Apify API token; required for real posts |
| `INSTAGRAM_PROVIDER` | `apify-official-ig` | Provider key from `src/lib/providers.ts` |
| `TIKTOK_PROVIDER` | `clockworks-tiktok` | Provider key from `src/lib/providers.ts` |
| `APIFY_MAX_CHARGE_USD` | `15` | Cost cap per fetch |
| `APIFY_TIMEOUT_SECS` | `1800` | Run timeout |
| `APIFY_MAX_COMMENTS` | `50000` | Comment limit passed to the actor |
| `FETCHES_PER_HOUR` | `5` | Paid fetches one visitor (by IP) may start per hour |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Public URL for canonical links, Open Graph, robots and sitemap |

The providers are the same actors as `scripts/provider-test`. Run that test
(see its README) to find which one returns the most complete results, then
point the env var at the winner.

## Deploying

- Set `APIFY_TOKEN` and `NEXT_PUBLIC_SITE_URL`, and keep `APIFY_MAX_CHARGE_USD`
  at a cost you're comfortable with per fetch.
- Visitors never see setup hints, Apify error details or run costs; those only
  appear under `npm run dev`. Details are logged on the server instead.
- `/api/runs` is public and each call spends Apify credit. The built-in
  per-IP limit (`FETCHES_PER_HOUR`) is kept in memory, so it only protects a
  single instance. On serverless or multi-instance hosting, add a rate-limit
  rule at your edge or WAF as well.
- Cancelling a fetch, or leaving the page mid-fetch, aborts the Apify run.

## Code map

| Path | What it does |
|---|---|
| `src/lib/providers.ts` | Actor list, field mappings, URL → platform detection |
| `src/lib/apify.ts` | Start a run, poll it, page through its dataset |
| `src/lib/normalize.ts` | Flatten replies, dedupe, map each provider onto one `Comment` shape |
| `src/lib/picker.ts` | Entry rules, eligible pool, unbiased winner draw |
| `src/app/api/runs` | `POST` starts a fetch; `GET /api/runs/:id` polls and returns comments |
| `src/app/page.tsx` | Landing page at `/` |
| `src/app/pick/page.tsx` | The picker at `/pick` |
| `src/components/Picker.tsx` | The picker UI |
| `src/components/site/SiteHeader.tsx` | Shared header, logo and footer |

```bash
npm test          # unit tests for normalisation and picking
npm run typecheck
```
