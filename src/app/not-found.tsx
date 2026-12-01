import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/site/SiteHeader';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
        <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Page not found</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">The page you’re looking for doesn’t exist or has moved.</p>
        <div className="mt-8 flex gap-3">
          <Link href="/" className="rounded-xl border border-zinc-300 px-5 py-2.5 font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
            Home
          </Link>
          <Link href="/pick" className="rounded-xl bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">
            Pick a winner
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
