'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { demoComments } from '@/lib/demo';
import { buildPool, DEFAULT_FILTERS, drawWinners, type Filters, parseList, secureRandomInt } from '@/lib/picker';
import { detectPlatform } from '@/lib/providers';
import type { Comment, Platform, RunStatusResponse, StartRunResponse } from '@/lib/types';

type Source = { kind: 'demo' } | { kind: 'post'; url: string; platform: Platform; warning?: string };

type FetchState =
  | { phase: 'idle' }
  | { phase: 'running'; status: string; startedAt: number; costUsd: number | null }
  | { phase: 'error'; message: string };

interface Draw {
  winners: Comment[];
  alternates: Comment[];
  poolSize: number;
  at: string;
}

const POLL_MS = 4000;

export function Picker({ apifyConfigured, showSetupHint = false }: { apifyConfigured: boolean; showSetupHint?: boolean }) {
  const [url, setUrl] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [fetchState, setFetchState] = useState<FetchState>({ phase: 'idle' });
  const cancelled = useRef(false);
  const activeRun = useRef<string | null>(null);

  const platform = detectPlatform(url);

  // Abort an in-flight run if the visitor closes or leaves the page.
  useEffect(() => {
    const onHide = () => stopRun();
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      stopRun();
    };
    // stopRun only touches refs, so binding it once is safe.
  }, []);

  async function fetchComments() {
    if (!platform) return;
    cancelled.current = false;
    setComments(null);
    setFetchState({ phase: 'running', status: 'STARTING', startedAt: Date.now(), costUsd: null });
    try {
      const startRes = await fetch('/api/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const start = await startRes.json();
      if (!startRes.ok) throw new Error(start.error ?? 'Could not start fetching comments.');
      const { runId, provider } = start as StartRunResponse;
      activeRun.current = runId;

      for (;;) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        if (cancelled.current) return;
        const res = await fetch(`/api/runs/${runId}?provider=${encodeURIComponent(provider)}`);
        const data = (await res.json()) as RunStatusResponse;
        if (!res.ok || data.error) throw new Error(data.error ?? 'Lost track of the run.');
        if (data.comments) {
          activeRun.current = null;
          setComments(data.comments);
          setSource({ kind: 'post', url, platform, warning: data.warning });
          setFetchState({ phase: 'idle' });
          return;
        }
        setFetchState((s) => (s.phase === 'running' ? { ...s, status: data.status, costUsd: data.costUsd } : s));
      }
    } catch (err) {
      activeRun.current = null;
      if (!cancelled.current) setFetchState({ phase: 'error', message: (err as Error).message });
    }
  }

  /** Stop polling and abort the paid run on the server, if one is in flight. */
  function stopRun() {
    cancelled.current = true;
    const runId = activeRun.current;
    activeRun.current = null;
    if (runId) fetch(`/api/runs/${runId}`, { method: 'DELETE', keepalive: true }).catch(() => {});
  }

  function loadDemo() {
    stopRun();
    setComments(demoComments());
    setSource({ kind: 'demo' });
    setFetchState({ phase: 'idle' });
  }

  function reset() {
    stopRun();
    setComments(null);
    setSource(null);
    setFetchState({ phase: 'idle' });
  }

  return (
    <div className="space-y-6">
      {!comments && (
        <SourceCard
          url={url}
          setUrl={setUrl}
          platform={platform}
          apifyConfigured={apifyConfigured}
          fetchState={fetchState}
          onFetch={fetchComments}
          onDemo={loadDemo}
          showSetupHint={showSetupHint}
          onCancel={() => {
            stopRun();
            setFetchState({ phase: 'idle' });
          }}
        />
      )}
      {comments && source && <Giveaway comments={comments} source={source} onReset={reset} />}
    </div>
  );
}

/* ---------------------------------------------------------------- source */

function SourceCard(props: {
  url: string;
  setUrl: (v: string) => void;
  platform: Platform | null;
  apifyConfigured: boolean;
  showSetupHint: boolean;
  fetchState: FetchState;
  onFetch: () => void;
  onDemo: () => void;
  onCancel: () => void;
}) {
  const { url, setUrl, platform, apifyConfigured, showSetupHint, fetchState, onFetch, onDemo, onCancel } = props;
  const running = fetchState.phase === 'running';
  const invalid = url.trim() !== '' && !platform;

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (platform && apifyConfigured && !running) onFetch();
        }}
      >
        <label htmlFor="post-url" className="text-sm font-medium">
          Post link
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="post-url"
            type="url"
            inputMode="url"
            placeholder="https://www.instagram.com/p/… or https://www.tiktok.com/@…/video/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={running}
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <Button type="submit" disabled={!platform || !apifyConfigured || running}>
            {running ? 'Fetching…' : 'Fetch comments'}
          </Button>
        </div>
        <p className="mt-2 h-5 text-sm">
          {invalid && <span className="text-red-600">That doesn’t look like an Instagram post/reel or TikTok video link.</span>}
          {platform && !running && (
            <span className="text-zinc-500">
              Detected <strong className="font-medium text-zinc-700 dark:text-zinc-300">{platform === 'instagram' ? 'Instagram' : 'TikTok'}</strong> post
            </span>
          )}
        </p>
      </form>

      {running && <RunProgress state={fetchState} onCancel={onCancel} />}

      {fetchState.phase === 'error' && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
          {fetchState.message}
        </div>
      )}

      {!apifyConfigured && (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {showSetupHint ? (
            <>
              Fetching real posts needs <code className="font-mono">APIFY_TOKEN</code> in <code className="font-mono">.env.local</code>. You can try the full
              flow with demo data. (Only shown in development.)
            </>
          ) : (
            <>Fetching comments from live posts is temporarily unavailable. You can still try the full flow with demo comments below.</>
          )}
        </p>
      )}

      <div className="mt-5 flex items-center gap-3 border-t border-zinc-200 pt-4 text-sm dark:border-zinc-800">
        <span className="text-zinc-500">No post handy?</span>
        <button type="button" onClick={onDemo} className="font-medium text-brand-600 hover:text-brand-700 hover:underline">
          Try with 1,200 demo comments
        </button>
      </div>
    </Card>
  );
}

function RunProgress({ state, onCancel }: { state: Extract<FetchState, { phase: 'running' }>; onCancel: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.max(0, Math.round((now - state.startedAt) / 1000));
  const label = state.status === 'STARTING' ? 'Starting scraper' : state.status === 'READY' ? 'Queued' : 'Collecting comments';

  return (
    <div className="mt-4 rounded-lg bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-800/60" aria-live="polite">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="size-2 animate-pulse rounded-full bg-brand-500" />
          <span className="font-medium">{label}…</span>
          <span className="text-zinc-500 tabular-nums">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
          </span>
        </div>
        <button type="button" onClick={onCancel} className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
          Cancel
        </button>
      </div>
      <p className="mt-1 text-zinc-500">
        Large posts can take several minutes.
        {state.costUsd != null && <> Cost so far: ${state.costUsd.toFixed(3)}.</>}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------- giveaway */

function Giveaway({ comments, source, onReset }: { comments: Comment[]; source: Source; onReset: () => void }) {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [termsText, setTermsText] = useState('');
  const [excludedText, setExcludedText] = useState('');
  const [winnerCount, setWinnerCount] = useState(1);
  const [alternateCount, setAlternateCount] = useState(2);
  const [draw, setDraw] = useState<Draw | null>(null);
  const [shuffling, setShuffling] = useState<string | null>(null);

  const platform: Platform = source.kind === 'post' ? source.platform : 'instagram';

  const effective = useMemo<Filters>(
    () => ({ ...filters, requiredTerms: parseList(termsText), excludedUsers: parseList(excludedText) }),
    [filters, termsText, excludedText],
  );
  const pool = useMemo(() => buildPool(comments, effective), [comments, effective]);

  const stats = useMemo(() => {
    const users = new Set(comments.map((c) => c.username.toLowerCase()));
    const eligibleUsers = new Set(pool.entries.map((c) => c.username.toLowerCase()));
    return { users: users.size, replies: comments.filter((c) => c.isReply).length, eligibleUsers: eligibleUsers.size };
  }, [comments, pool]);

  const canDraw = stats.eligibleUsers > 0 && winnerCount > 0;

  function runDraw() {
    if (!canDraw) return;
    const picked = drawWinners(pool.entries, winnerCount + alternateCount);
    const names = pool.entries.map((e) => e.username);
    const started = Date.now();
    const tick = () => {
      if (Date.now() - started > 1400) {
        setShuffling(null);
        setDraw({
          winners: picked.slice(0, winnerCount),
          alternates: picked.slice(winnerCount),
          poolSize: pool.entries.length,
          at: new Date().toISOString(),
        });
        return;
      }
      setShuffling(names[secureRandomInt(names.length)]);
      setTimeout(tick, 60);
    };
    setDraw(null);
    tick();
  }

  function reroll(index: number) {
    if (!draw) return;
    const taken = [...draw.winners, ...draw.alternates].map((w) => w.username);
    const [next] = drawWinners(pool.entries, 1, taken);
    if (!next) return;
    const winners = [...draw.winners];
    winners[index] = next;
    setDraw({ ...draw, winners });
  }

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setDraw(null);
  };

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-zinc-500">{source.kind === 'demo' ? 'Demo post' : platform === 'instagram' ? 'Instagram post' : 'TikTok video'}</p>
            {source.kind === 'post' ? (
              <a href={source.url} target="_blank" rel="noreferrer" className="block truncate font-medium hover:underline">
                {source.url}
              </a>
            ) : (
              <p className="font-medium">Sample comments, generated locally</p>
            )}
          </div>
          <button type="button" onClick={onReset} className="text-sm font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
            ← Use another post
          </button>
        </div>
        {source.kind === 'post' && source.warning && (
          <p role="alert" className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            {source.warning}
          </p>
        )}
        <dl className="mt-5 grid grid-cols-3 gap-3">
          <Stat label="Comments" value={comments.length} />
          <Stat label="Commenters" value={stats.users} />
          <Stat label="Replies" value={stats.replies} />
        </dl>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">Entry rules</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Toggle
            label="One entry per person"
            hint="Commenting many times doesn’t add chances"
            checked={filters.oneEntryPerUser}
            onChange={(v) => set('oneEntryPerUser', v)}
          />
          <Toggle
            label="Count replies"
            hint="Include replies to other comments"
            checked={filters.includeReplies}
            onChange={(v) => set('includeReplies', v)}
          />
          <Field label="Friends tagged" hint="Minimum distinct @mentions per comment">
            <select
              value={filters.minMentions}
              onChange={(e) => set('minMentions', Number(e.target.value))}
              className={inputClass}
            >
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? 'No requirement' : `At least ${n}`}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Comment deadline" hint="Ignore comments after this time (your local time)">
            <input
              type="datetime-local"
              value={filters.deadline ? toLocalInput(filters.deadline) : ''}
              onChange={(e) => set('deadline', e.target.value ? new Date(e.target.value).toISOString() : undefined)}
              className={inputClass}
            />
          </Field>
          <Field label="Must include" hint="Words or #hashtags, separated by commas">
            <input
              value={termsText}
              onChange={(e) => {
                setTermsText(e.target.value);
                setDraw(null);
              }}
              placeholder="#giveaway"
              className={inputClass}
            />
          </Field>
          <Field label="Exclude accounts" hint="Your own account, staff, previous winners">
            <input
              value={excludedText}
              onChange={(e) => {
                setExcludedText(e.target.value);
                setDraw(null);
              }}
              placeholder="@yourbrand, @teammate"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-6 rounded-lg bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-800/60">
          <p>
            <strong className="text-base tabular-nums">{stats.eligibleUsers.toLocaleString()}</strong> eligible{' '}
            {stats.eligibleUsers === 1 ? 'person' : 'people'}
            {!filters.oneEntryPerUser && <> with {pool.entries.length.toLocaleString()} entries</>}
          </p>
          <RejectionSummary rejected={pool.rejected} />
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Winners" className="w-28">
            <input
              type="number"
              min={1}
              max={100}
              value={winnerCount}
              onChange={(e) => setWinnerCount(clamp(Number(e.target.value), 1, 100))}
              className={inputClass}
            />
          </Field>
          <Field label="Backups" className="w-28">
            <input
              type="number"
              min={0}
              max={20}
              value={alternateCount}
              onChange={(e) => setAlternateCount(clamp(Number(e.target.value), 0, 20))}
              className={inputClass}
            />
          </Field>
          <Button onClick={runDraw} disabled={!canDraw || shuffling != null} className="flex-1 py-3 text-base sm:flex-none sm:px-8">
            {draw ? 'Draw again' : 'Draw winners'}
          </Button>
        </div>
        {winnerCount > stats.eligibleUsers && stats.eligibleUsers > 0 && (
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
            Only {stats.eligibleUsers} eligible {stats.eligibleUsers === 1 ? 'person' : 'people'}, so fewer winners will be drawn.
          </p>
        )}

        {shuffling && (
          <div className="mt-6 rounded-xl border border-dashed border-zinc-300 py-10 text-center dark:border-zinc-700" aria-hidden>
            <p className="text-sm text-zinc-500">Shuffling {pool.entries.length.toLocaleString()} entries…</p>
            <p className="mt-2 truncate px-4 text-2xl font-semibold">@{shuffling}</p>
          </div>
        )}

        {draw && <Results draw={draw} platform={platform} onReroll={reroll} filters={effective} source={source} />}
      </Card>
    </>
  );
}

function RejectionSummary({ rejected }: { rejected: ReturnType<typeof buildPool>['rejected'] }) {
  const parts = [
    [rejected.repeat, 'repeat comments'],
    [rejected.replies, 'replies'],
    [rejected.mentions, 'too few tags'],
    [rejected.terms, 'missing required words'],
    [rejected.excluded, 'excluded accounts'],
    [rejected.late, 'after the deadline'],
  ].filter(([n]) => (n as number) > 0) as [number, string][];
  if (parts.length === 0) return null;
  return (
    <p className="mt-1 text-zinc-500">
      Left out: {parts.map(([n, label]) => `${n.toLocaleString()} ${label}`).join(' · ')}
    </p>
  );
}

/* --------------------------------------------------------------- results */

function Results(props: { draw: Draw; platform: Platform; onReroll: (i: number) => void; filters: Filters; source: Source }) {
  const { draw, platform, onReroll, filters, source } = props;
  const [copied, setCopied] = useState(false);

  const summary = useMemo(() => {
    const lines = [
      `Giveaway draw – ${new Date(draw.at).toLocaleString()}`,
      source.kind === 'post' ? `Post: ${source.url}` : 'Post: demo data',
      `Eligible entries: ${draw.poolSize}`,
      '',
      'Winners:',
      ...draw.winners.map((w, i) => `${i + 1}. @${w.username}`),
    ];
    if (draw.alternates.length) lines.push('', 'Backups:', ...draw.alternates.map((w, i) => `${i + 1}. @${w.username}`));
    return lines.join('\n');
  }, [draw, source]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  function downloadCsv() {
    const rows = [
      ['role', 'rank', 'username', 'comment', 'commented_at', 'comment_id'],
      ...draw.winners.map((w, i) => ['winner', i + 1, w.username, w.text, w.timestamp ?? '', w.id]),
      ...draw.alternates.map((w, i) => ['backup', i + 1, w.username, w.text, w.timestamp ?? '', w.id]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `giveaway-winners-${draw.at.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="mt-6">
      <h2 className="text-lg font-semibold">{draw.winners.length === 1 ? 'Winner' : 'Winners'}</h2>
      <ol className="mt-3 space-y-3">
        {draw.winners.map((w, i) => (
          <li key={w.id} className="animate-pop rounded-xl border border-brand-100 bg-brand-50 p-4 dark:border-brand-700/40 dark:bg-brand-700/10">
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <ProfileLink username={w.username} platform={platform} className="text-lg font-semibold" />
                <p className="mt-1 text-sm break-words text-zinc-700 dark:text-zinc-300">{w.text || <em className="text-zinc-400">(no text)</em>}</p>
                {w.timestamp && <p className="mt-1 text-xs text-zinc-500">{new Date(w.timestamp).toLocaleString()}</p>}
              </div>
              <button
                type="button"
                onClick={() => onReroll(i)}
                title="Replace this winner with a new random pick"
                aria-label={`Reroll winner ${i + 1}`}
                className="shrink-0 rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-white hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                Reroll
              </button>
            </div>
          </li>
        ))}
      </ol>

      {draw.alternates.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-zinc-500 uppercase">Backups, in order</h3>
          <ol className="mt-2 divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {draw.alternates.map((w, i) => (
              <li key={w.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="w-5 text-zinc-400 tabular-nums">{i + 1}</span>
                <ProfileLink username={w.username} platform={platform} className="font-medium" />
                <span className="min-w-0 flex-1 truncate text-zinc-500">{w.text}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={copy}>
          {copied ? 'Copied' : 'Copy results'}
        </Button>
        <Button variant="secondary" onClick={downloadCsv}>
          Download CSV
        </Button>
        <p className="ml-auto text-xs text-zinc-500">
          Drawn {new Date(draw.at).toLocaleTimeString()} from {draw.poolSize.toLocaleString()} entries
          {filters.oneEntryPerUser ? ', one per person' : ''}, using your browser’s secure random generator.
        </p>
      </div>
    </div>
  );
}

function ProfileLink({ username, platform, className = '' }: { username: string; platform: Platform; className?: string }) {
  const href = platform === 'instagram' ? `https://www.instagram.com/${username}/` : `https://www.tiktok.com/@${username}`;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`hover:underline ${className}`}>
      @{username}
    </a>
  );
}

/* ------------------------------------------------------------ primitives */

const inputClass =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900';

function Card({ children }: { children: React.ReactNode }) {
  return <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/60">{children}</section>;
}

function Button({
  variant = 'primary',
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  const styles =
    variant === 'primary'
      ? 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-zinc-300 disabled:text-zinc-500 dark:disabled:bg-zinc-800'
      : 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800';
  return (
    <button
      type="button"
      {...rest}
      className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${styles} ${className}`}
    />
  );
}

function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium">{label}</span>
      {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="text-sm font-medium">{label}</span>
        <span className="block text-xs text-zinc-500">{hint}</span>
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-zinc-300 transition-colors peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/40 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5 dark:bg-zinc-700" />
    </label>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-zinc-100 px-3 py-2.5 dark:bg-zinc-800/60">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value.toLocaleString()}</dd>
    </div>
  );
}

function clamp(n: number, min: number, max: number) {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
