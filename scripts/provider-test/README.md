# Provider completeness test

Checks whether a scraping provider returns every comment on a large post, how
long it takes, and what it costs. The result decides which provider the app
uses and whether the pricing tiers hold up.

## Run it

1. Create an Apify account and copy your API token.
2. Copy `config.example.json` to `config.json`.
3. In `config.json`, replace the post URLs with real public posts that have
   5,000+ comments, and set `expectedComments` to the count the app shows.
4. Run:

```bash
APIFY_TOKEN=your_token node scripts/provider-test/run.mjs
```

Each run is capped at `maxChargeUsdPerRun` (15 USD by default).

## Reading the output

| Column | Meaning |
|---|---|
| `expected` | The comment count you entered from the platform |
| `unique` | Distinct comments returned, replies included |
| `complete` | `unique` divided by `expected` |
| `dupes` | Comments returned more than once |
| `users` | Distinct commenters, which is the giveaway entrant pool |
| `cost $` | What Apify reports for the run; `?` means it was not reported |
| `$/1k` | Cost per 1,000 unique comments |

The platform's count usually includes replies, so a provider that skips
replies will show low completeness even when every top-level comment arrived.
Raw items for every run are saved under `results/` so you can inspect them.

To re-check saved items without paying for another run:

```bash
node scripts/provider-test/run.mjs --analyze results/<run>/<file>.json <providerKey>
```

## Adding a provider

Add an entry under `providers` in `config.json`: the Apify actor name, its
input (use `{{url}}` and `{{limit}}` as placeholders), and the field names its
items use for comment ID, username and text. Set `"enabled": false` on any
provider you want to skip.

## Free Apify plans give misleading results

Several providers cap or truncate output on a free Apify plan (first page of
comments only, or 10 items per run). Test on a paid plan, otherwise low
completeness reflects the plan and not the provider.
