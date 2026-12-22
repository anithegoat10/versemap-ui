'use client';

import Link from 'next/link';
import { orderStops } from '../lib/discover';
import { loadPins, pinStore } from '../lib/pinStore';
import { clearTrip, setTrip, tripStore } from '../lib/trip';
import type { NormalizedPin } from '../lib/types';
import { CardSkeletons } from './ExploreView';
import Itinerary from './Itinerary';

export default function TripView() {
  const ids = tripStore.use((saved) => saved);
  const { pins, status, error } = pinStore.use((state) => state);

  if (status === 'loading') return <CardSkeletons />;
  if (status === 'error') {
    return (
      <div role="alert" className="mt-8 rounded-[24px] bg-mist p-7">
        <p className="text-lg">{error} Your saved stops are safe in this browser.</p>
        <button type="button" onClick={loadPins} className="btn btn-solid mt-5">
          Try again
        </button>
      </div>
    );
  }

  const stops = ids.map((id) => pins.find((pin) => pin.id === id)).filter((pin) => pin !== undefined);
  if (stops.length === 0) {
    return (
      <div className="mt-8 rounded-[28px] bg-mist p-7 md:p-12">
        <h2 className="title text-[28px] leading-tight md:text-[36px]">Nothing saved yet</h2>
        <p className="mt-3 max-w-[52ch] text-lg leading-7">
          Press the heart on any landmark and it lands here, on one map and in walking order. No account needed: your
          trip stays in this browser.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/explore" className="btn btn-solid">
            Find landmarks
          </Link>
          <Link href="/trails" className="btn btn-line">
            Start from a trail
          </Link>
        </div>
      </div>
    );
  }

  const save = (next: NormalizedPin[]) => setTrip(next.map((pin) => pin.id));
  return (
    <div className="mt-6">
      <Itinerary name="My VerseMap trip" stops={stops} onChange={save}>
        {2 < stops.length && (
          <button type="button" onClick={() => save(orderStops(stops))} className="btn btn-line">
            Put in walking order
          </button>
        )}
        <button
          type="button"
          onClick={clearTrip}
          className="flex min-h-12 items-center px-2 font-semibold text-plaque underline underline-offset-4"
        >
          Remove all
        </button>
      </Itinerary>
    </div>
  );
}
