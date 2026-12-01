import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/site/SiteHeader';

const steps = [
  {
    title: 'Paste your post link',
    body: 'Any public Instagram post or reel, or a TikTok video. We collect every comment, replies included.',
  },
  {
    title: 'Set your entry rules',
    body: 'Decide who counts. The eligible count updates live as you change the rules, so there are no surprises.',
  },
  {
    title: 'Draw your winners',
    body: 'Pick one winner or several, plus backups. Copy the results or download them as a CSV for your records.',
  },
];

const rules = [
  ['One entry per person', 'Stop comment spammers from stacking the odds.'],
  ['Count replies or not', 'Include replies to other comments, or only top-level entries.'],
  ['Minimum friends tagged', 'Require entrants to tag one, two or more @friends.'],
  ['Required words or hashtags', 'Only count comments that include your keyword or #hashtag.'],
  ['Excluded accounts', 'Leave out your own account, your team and brand partners.'],
  ['Comment deadline', 'Ignore anything posted after the giveaway closed.'],
];

const fairness = [
  ['Truly random', 'Winners are drawn with your browser’s cryptographic random generator, not a predictable shuffle.'],
  ['No double winners', 'The same person can never win twice in one draw, even with backups.'],
  ['Reroll one, not all', 'If a winner doesn’t respond, redraw just that slot and keep the rest.'],
];

const faqs = [
  [
    'Which platforms are supported?',
    'Instagram posts and reels, and TikTok videos. The post needs to be public so its comments can be collected.',
  ],
  [
    'Do I need to log in or connect my account?',
    'No. There are no accounts and you never hand over your Instagram or TikTok password. Just paste a link.',
  ],
  [
    'Does it get every comment?',
    'It collects all comments and their replies, then removes duplicates, so large giveaways with thousands of comments are covered.',
  ],
  [
    'How do I prove the draw was fair?',
    'Download the results as a CSV, or screen-record the draw. The winner is picked with cryptographic randomness and the eligible count is shown before you draw.',
  ],
  [
    'Do you store my data?',
    'No. Comments are fetched for your draw and kept in your browser. Nothing is saved on our servers.',
  ],
  ['Can I try it without a real post?', 'Yes. Open the picker and choose “Try with demo comments” to walk through the whole flow.'],
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 -top-40 -z-10 h-[32rem] bg-[radial-gradient(50%_50%_at_50%_50%,var(--color-brand-100),transparent)] opacity-80 dark:opacity-20"
          />
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
            <div className="text-center lg:text-left">
              <p className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white px-3 py-1 text-xs font-medium text-brand-700 dark:border-brand-700/40 dark:bg-zinc-900 dark:text-brand-500">
                Instagram · TikTok
              </p>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                Pick a <span className="text-brand-600">fair</span> giveaway winner from your comments
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-lg text-pretty text-zinc-600 lg:mx-0 dark:text-zinc-400">
                Paste your post link, set your entry rules, and draw random winners from every comment. No login, no
                spreadsheets, no scrolling.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                <Link
                  href="/pick"
                  className="rounded-xl bg-brand-600 px-6 py-3 text-base font-semibold text-white shadow-sm hover:bg-brand-700"
                >
                  Pick a winner now
                </Link>
                <a
                  href="#how-it-works"
                  className="rounded-xl border border-zinc-300 bg-white px-6 py-3 text-base font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-4 text-sm text-zinc-500">No account or login needed</p>
            </div>
            <HeroPreview />
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-16 border-y border-zinc-200 bg-white py-16 sm:py-24 dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="mx-auto max-w-6xl px-4">
            <SectionHeading eyebrow="How it works" title="Three steps from post to winner" />
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6 dark:border-zinc-800 dark:bg-zinc-950">
                  <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">{i + 1}</span>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-zinc-600 dark:text-zinc-400">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Rules */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4">
            <SectionHeading
              eyebrow="Entry rules"
              title="Only real entries make it into the draw"
              body="Match the rules you announced in your post. Everything is optional, so use as few or as many as you need."
            />
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rules.map(([title, body]) => (
                <li key={title} className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <Check />
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Fairness + privacy */}
        <section className="border-y border-zinc-200 bg-white py-16 sm:py-24 dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 lg:grid-cols-2">
            <div>
              <SectionHeading align="left" eyebrow="Fair by design" title="A draw your followers can trust" />
              <dl className="mt-8 space-y-6">
                {fairness.map(([title, body]) => (
                  <div key={title}>
                    <dt className="font-semibold">{title}</dt>
                    <dd className="mt-1 text-zinc-600 dark:text-zinc-400">{body}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rounded-2xl bg-zinc-900 p-8 text-zinc-100 sm:p-10 dark:bg-zinc-800/60">
              <p className="text-sm font-semibold tracking-wide text-brand-500 uppercase">Private by default</p>
              <h3 className="mt-3 text-2xl font-bold tracking-tight">Your password stays yours</h3>
              <p className="mt-4 text-zinc-300">
                There’s nothing to sign up for and no account to connect. We read the public comments on the link you
                paste, and the draw happens in your browser. Nothing is stored on our servers.
              </p>
              <ul className="mt-6 space-y-2 text-sm text-zinc-300">
                <li>✓ No Instagram or TikTok login</li>
                <li>✓ No sign-up or email</li>
                <li>✓ Results only leave your browser when you export them</li>
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4">
            <SectionHeading eyebrow="FAQ" title="Questions, answered" />
            <div className="mt-10 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
              {faqs.map(([q, a]) => (
                <details key={q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {q}
                    <span aria-hidden className="text-xl leading-none text-zinc-400 transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-zinc-600 dark:text-zinc-400">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-4 pb-20">
          <div className="mx-auto max-w-6xl rounded-3xl bg-brand-600 px-6 py-14 text-center text-white sm:py-16">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Ready to announce your winner?</h2>
            <p className="mx-auto mt-3 max-w-xl text-brand-100">Paste your link and have a fair result in minutes.</p>
            <Link
              href="/pick"
              className="mt-8 inline-block rounded-xl bg-white px-6 py-3 font-semibold text-brand-700 shadow-sm hover:bg-brand-50"
            >
              Pick a winner now
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
  align = 'center',
}: {
  eyebrow: string;
  title: string;
  body?: string;
  align?: 'center' | 'left';
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : ''}>
      <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {body && <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">{body}</p>}
    </div>
  );
}

function Check() {
  return (
    <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-600 dark:bg-brand-700/20">
      ✓
    </span>
  );
}

/** Static illustration of the picker's result, mirroring the real UI's styling. */
function HeroPreview() {
  return (
    <div aria-hidden className="mx-auto w-full max-w-md rotate-1 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl shadow-brand-600/10 select-none dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-sm text-zinc-500">Instagram post</p>
      <p className="truncate font-medium">instagram.com/p/summer-giveaway</p>
      <dl className="mt-4 grid grid-cols-3 gap-2">
        {[
          ['Comments', '4,812'],
          ['Commenters', '2,207'],
          ['Eligible', '1,964'],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg bg-zinc-100 px-3 py-2 dark:bg-zinc-800/60">
            <dt className="text-xs text-zinc-500">{l}</dt>
            <dd className="text-lg font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-sm font-semibold">Winner</p>
      <div className="mt-2 rounded-xl border border-brand-100 bg-brand-50 p-4 dark:border-brand-700/40 dark:bg-brand-700/10">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-brand-600 font-semibold text-white">M</span>
          <div className="min-w-0">
            <p className="font-semibold">@maya.creates</p>
            <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">Love this! 😍 @sam_r @jules.k #summerdrop</p>
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm font-semibold">Backups</p>
      <ul className="mt-2 divide-y divide-zinc-200 rounded-xl border border-zinc-200 text-sm dark:divide-zinc-800 dark:border-zinc-800">
        <li className="px-3 py-2">@daniel.o</li>
        <li className="px-3 py-2">@priya_bakes</li>
      </ul>
    </div>
  );
}
