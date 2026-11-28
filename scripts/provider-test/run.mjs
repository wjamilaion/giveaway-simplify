#!/usr/bin/env node
// Provider completeness test.
//
// Runs each enabled provider against each test post and reports how many
// comments came back compared with the count the platform shows, how long it
// took, and what it cost. No dependencies; needs Node 20+.
//
//   APIFY_TOKEN=... node scripts/provider-test/run.mjs [config.json]
//   node scripts/provider-test/run.mjs --analyze <items.json> <providerKey> [config.json]

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const API = 'https://api.apify.com/v2';
const TERMINAL = new Set(['SUCCEEDED', 'FAILED', 'TIMED-OUT', 'ABORTED']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Read a dotted path such as "user.username" from an object. */
export function pick(obj, path) {
  if (!path) return undefined;
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/** Replace "{{url}}" and "{{limit}}" anywhere inside an input template. */
export function fillTemplate(template, vars) {
  if (typeof template === 'string') {
    if (template === '{{limit}}') return vars.limit;
    return template.replaceAll('{{url}}', vars.url);
  }
  if (Array.isArray(template)) return template.map((t) => fillTemplate(t, vars));
  if (template && typeof template === 'object') {
    return Object.fromEntries(
      Object.entries(template).map(([k, v]) => [k, fillTemplate(v, vars)]),
    );
  }
  return template;
}

/**
 * Turn raw provider items into comparable numbers.
 * `fields` maps this provider's item shape: id, username, text, plus optional
 * nestedReplies (array of replies inside a parent) and error (marks a failed item).
 */
export function analyze(items, fields) {
  const flat = [];
  let errorItems = 0;
  let replies = 0;

  for (const item of items) {
    if (fields.error && pick(item, fields.error) != null) {
      errorItems += 1;
      continue;
    }
    flat.push(item);
    const nested = fields.nestedReplies ? pick(item, fields.nestedReplies) : null;
    if (Array.isArray(nested)) {
      for (const reply of nested) {
        flat.push(reply);
        replies += 1;
      }
    }
  }

  const ids = new Set();
  const users = new Set();
  let missingId = 0;
  let missingUser = 0;
  let emptyText = 0;

  for (const c of flat) {
    const id = pick(c, fields.id);
    const user = pick(c, fields.username);
    const text = pick(c, fields.text);
    if (id == null) missingId += 1;
    else ids.add(String(id));
    if (user == null || user === '') missingUser += 1;
    else users.add(String(user).toLowerCase());
    if (text == null || String(text).trim() === '') emptyText += 1;
  }

  return {
    rawItems: items.length,
    errorItems,
    comments: flat.length,
    nestedReplies: replies,
    uniqueComments: ids.size,
    duplicates: flat.length - missingId - ids.size,
    uniqueUsers: users.size,
    missingId,
    missingUser,
    emptyText,
  };
}

async function api(token, path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${init.method ?? 'GET'} ${path} -> ${res.status}: ${body.slice(0, 300)}`);
  }
  return res;
}

async function runActor(token, actor, input, { maxChargeUsd, timeoutSecs }) {
  const params = new URLSearchParams();
  if (maxChargeUsd) params.set('maxTotalChargeUsd', String(maxChargeUsd));
  if (timeoutSecs) params.set('timeout', String(timeoutSecs));
  const actorId = actor.replace('/', '~');

  const started = Date.now();
  const res = await api(token, `/actors/${actorId}/runs?${params}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  let run = (await res.json()).data;

  while (!TERMINAL.has(run.status)) {
    await sleep(5000);
    run = (await (await api(token, `/actor-runs/${run.id}`)).json()).data;
    process.stdout.write(`\r    ${run.status} ${Math.round((Date.now() - started) / 1000)}s   `);
  }
  process.stdout.write('\n');
  return { run, seconds: (Date.now() - started) / 1000 };
}

async function fetchItems(token, datasetId) {
  const items = [];
  const limit = 1000;
  for (let offset = 0; ; offset += limit) {
    const res = await api(token, `/datasets/${datasetId}/items?format=json&offset=${offset}&limit=${limit}`);
    const page = await res.json();
    items.push(...page);
    if (page.length < limit) break;
  }
  return items;
}

function pct(n, d) {
  return d ? `${((n / d) * 100).toFixed(1)}%` : 'n/a';
}

function printTable(rows) {
  const cols = [
    ['post', (r) => r.post],
    ['provider', (r) => r.provider],
    ['status', (r) => r.status],
    ['expected', (r) => r.expected ?? '?'],
    ['unique', (r) => r.stats?.uniqueComments ?? '-'],
    ['complete', (r) => (r.stats ? pct(r.stats.uniqueComments, r.expected) : '-')],
    ['dupes', (r) => r.stats?.duplicates ?? '-'],
    ['users', (r) => r.stats?.uniqueUsers ?? '-'],
    ['secs', (r) => (r.seconds != null ? Math.round(r.seconds) : '-')],
    ['cost $', (r) => (r.costUsd != null ? r.costUsd.toFixed(3) : '?')],
    ['$/1k', (r) => (r.costUsd != null && r.stats?.uniqueComments
      ? ((r.costUsd / r.stats.uniqueComments) * 1000).toFixed(2) : '?')],
  ];
  const table = [cols.map(([h]) => h), ...rows.map((r) => cols.map(([, f]) => String(f(r))))];
  const widths = cols.map((_, i) => Math.max(...table.map((row) => row[i].length)));
  for (const row of table) console.log(row.map((c, i) => c.padEnd(widths[i])).join('  '));
}

async function loadConfig(path) {
  const file = resolve(path ?? join(HERE, 'config.json'));
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error(`Config not found at ${file}. Copy config.example.json to config.json and edit it.`);
    }
    throw err;
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args[0] === '--analyze') {
    const [, itemsPath, providerKey, configPath] = args;
    const config = await loadConfig(configPath);
    const provider = config.providers[providerKey];
    if (!provider) throw new Error(`Unknown provider "${providerKey}"`);
    const items = JSON.parse(await readFile(itemsPath, 'utf8'));
    console.log(analyze(items, provider.fields));
    return;
  }

  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error('Set APIFY_TOKEN in the environment.');
  const config = await loadConfig(args[0]);
  const outDir = join(HERE, 'results', new Date().toISOString().replace(/[:.]/g, '-'));
  await mkdir(outDir, { recursive: true });

  const rows = [];
  for (const post of config.posts) {
    for (const [key, provider] of Object.entries(config.providers)) {
      if (provider.enabled === false || provider.platform !== post.platform) continue;
      console.log(`\n${post.label} x ${key}`);
      const row = { post: post.label, provider: key, expected: post.expectedComments, url: post.url };
      try {
        const limit = Math.ceil((post.expectedComments ?? 10000) * 1.2);
        const input = fillTemplate(provider.input, { url: post.url, limit });
        const { run, seconds } = await runActor(token, provider.actor, input, {
          maxChargeUsd: config.maxChargeUsdPerRun,
          timeoutSecs: config.timeoutSecsPerRun,
        });
        const items = await fetchItems(token, run.defaultDatasetId);
        await writeFile(join(outDir, `${post.label}__${key}.json`), JSON.stringify(items));
        Object.assign(row, {
          status: run.status,
          seconds,
          costUsd: typeof run.usageTotalUsd === 'number' ? run.usageTotalUsd : null,
          runId: run.id,
          stats: analyze(items, provider.fields),
        });
      } catch (err) {
        row.status = 'ERROR';
        row.error = err.message;
        console.log(`    ${err.message}`);
      }
      rows.push(row);
    }
  }

  await writeFile(join(outDir, 'summary.json'), JSON.stringify(rows, null, 2));
  console.log('');
  printTable(rows);
  console.log(`\nRaw items and summary.json saved in ${outDir}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
