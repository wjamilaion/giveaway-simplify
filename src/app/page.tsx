import { Picker } from '@/components/Picker';
import { serverConfig } from '@/lib/server-config';

export const dynamic = 'force-dynamic';

export default function Home() {
  const { token } = serverConfig();
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <header className="mb-8 text-center">
        <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">Giveaway Simplify</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Pick a winner from the comments</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          Paste an Instagram or TikTok post. We collect every comment, apply your rules, and draw winners at random.
        </p>
      </header>
      <Picker apifyConfigured={Boolean(token)} />
    </main>
  );
}
