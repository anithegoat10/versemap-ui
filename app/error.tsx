'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="page pt-16 md:pt-24">
      <h1 className="title text-[42px] leading-[1.05] md:text-[60px]">This page did not load</h1>
      <p className="mt-5 max-w-[52ch] text-lg leading-7 text-muted">
        {/* Production hides server messages, so say what is most likely. */}
        The landmark database may be busy. Wait a moment, then try again.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={retry} className="btn btn-solid">
          Try again
        </button>
        <Link href="/explore" className="btn btn-line">
          Explore the map
        </Link>
      </div>
    </div>
  );
}
