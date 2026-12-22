'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { tripStore } from '../lib/trip';

const LINKS = [
  { href: '/explore', label: 'Explore' },
  { href: '/trails', label: 'Trails' },
  { href: '/my-trip', label: 'My Trip' },
];

function Links({ pathname = '' }: { pathname?: string }) {
  const count = tripStore.use((ids) => ids.length);
  return LINKS.map(({ href, label }) => (
    <Link
      key={href}
      href={href}
      aria-current={pathname.startsWith(href) ? 'page' : undefined}
      className="flex min-h-11 items-center gap-2 rounded-full px-3 font-medium hover:bg-mist aria-[current=page]:text-plaque sm:px-4"
    >
      {label}
      {href === '/my-trip' && 0 < count && (
        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-plaque px-1.5 text-[13px] font-semibold text-white">
          {count}
          <span className="sr-only"> saved</span>
        </span>
      )}
    </Link>
  ));
}

function CurrentLinks() {
  return <Links pathname={usePathname()} />;
}

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 h-(--header) border-b border-line/60 bg-white">
      <div className="page flex h-full items-center justify-between gap-2">
        <Link href="/" className="title flex min-h-11 items-center text-[26px] md:text-[30px]">
          VerseMap
        </Link>
        <nav aria-label="Main" className="-mr-3 flex text-[15px] sm:-mr-4 sm:text-base">
          <Suspense fallback={<Links />}>
            <CurrentLinks />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
