import type { Metadata } from 'next';
import { Picker } from '@/components/Picker';
import { SiteFooter, SiteHeader } from '@/components/site/SiteHeader';
import { serverConfig } from '@/lib/server-config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pick a winner',
  description: 'Paste an Instagram or TikTok post link, set your entry rules, and draw random winners from the comments.',
  alternates: { canonical: '/pick' },
};

export default function PickPage() {
  const { token, isDev } = serverConfig();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-16">
        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Pick a winner from the comments</h1>
          <p className="mt-3 text-zinc-600 dark:text-zinc-400">
            Paste an Instagram or TikTok post. We collect every comment, apply your rules, and draw winners at random.
          </p>
        </header>
        <Picker apifyConfigured={Boolean(token)} showSetupHint={isDev} />
      </main>
      <SiteFooter />
    </>
  );
}
