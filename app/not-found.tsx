import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="page pt-16 md:pt-24">
      <h1 className="title text-[42px] leading-[1.05] md:text-[60px]">We could not find that place</h1>
      <p className="mt-5 max-w-[52ch] text-lg leading-7 text-muted">
        The address may be wrong, or the landmark may have been taken off the map.
      </p>
      <Link href="/explore" className="btn btn-solid mt-8">
        Explore the map
      </Link>
    </div>
  );
}
