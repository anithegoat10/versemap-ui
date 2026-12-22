'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { stopAudio } from '../lib/audio';
import { loadPins, watchPins } from '../lib/pinStore';
import { checkSpotify, readSpotifyReturn } from '../lib/spotify';
import { loadTrip, watchTrip } from '../lib/trip';

/** Starts everything that outlives a single page. Renders nothing. */
export default function AppEffects() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    loadTrip();
    loadPins();
    const stopTrip = watchTrip();
    const stopPins = watchPins();
    const returnTo = readSpotifyReturn();
    if (returnTo) router.replace(returnTo);
    checkSpotify();
    return () => {
      stopTrip();
      stopPins();
    };
  }, [router]);

  // Pages are hidden rather than removed when you leave them, so sound has to be stopped here.
  useEffect(() => stopAudio, [pathname]);

  return null;
}
