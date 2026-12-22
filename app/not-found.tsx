import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="page grid grid-cols-1 items-center gap-12 pt-12 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:pt-20">
      <div>
        <h1 className="title max-w-[14ch] text-[42px] leading-[1.05] md:text-[60px]">We could not find that place</h1>
        <p className="mt-5 max-w-[46ch] text-lg leading-7 text-muted">
          The address may be wrong, or the landmark may have been taken off the map.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/explore" className="btn btn-solid">
            Explore the map
          </Link>
          <Link href="/trails" className="btn btn-line">
            See the trails
          </Link>
          <Link href="/" className="btn btn-line">
            Go to the homepage
          </Link>
        </div>
      </div>
      <div aria-hidden="true" className="mx-auto aspect-square w-full max-w-[340px] rounded-full bg-plaque p-3 text-white">
        <div className="flex size-full flex-col items-center justify-center rounded-full border-4 border-white px-10 text-center">
          <p className="title text-[84px] leading-none">404</p>
          <p className="mt-3 text-lg leading-6 font-medium">No song was written here</p>
        </div>
      </div>
    </div>
  );
}
