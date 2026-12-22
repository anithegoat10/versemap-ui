'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { orderStops } from '../lib/discover';
import { notify, notifyError } from '../lib/notice';
import { loadPins, pinStore } from '../lib/pinStore';
import { addTripStops, buildTripLink, clearTrip, readTripLink, setTrip, tripStore } from '../lib/trip';
import type { NormalizedPin } from '../lib/types';
import { CardSkeletons } from './ExploreView';
import Itinerary from './Itinerary';

export function TripTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="title text-[42px] leading-[1.05] md:text-[60px] xl:text-[72px]">{children}</h1>;
}

/** Your own saved stops, or someone else's when the address carries them. */
export default function TripView() {
  const shared = useSearchParams().get('stops');
  return shared === null ? (
    <>
      <TripTitle>My Trip</TripTitle>
      <TripStops />
    </>
  ) : (
    <>
      <TripTitle>A trip for you</TripTitle>
      <TripStops sharedIds={readTripLink(shared)} />
    </>
  );
}

async function copyTripLink(ids: string[]) {
  const link = buildTripLink(ids);
  try {
    await navigator.clipboard.writeText(link);
    notify('Trip link copied. Anyone can open it, no account needed.');
  } catch {
    notifyError(`Your browser blocked copying. Select and copy this link instead: ${link}`);
  }
}

function TripStops({ sharedIds }: { sharedIds?: string[] }) {
  const router = useRouter();
  const savedIds = tripStore.use((saved) => saved);
  const ids = sharedIds ?? savedIds;
  const { pins, status, error } = pinStore.use((state) => state);

  if (status === 'loading') return <CardSkeletons />;
  if (status === 'error') {
    return (
      <div role="alert" className="mt-8 rounded-[24px] bg-mist p-7">
        <p className="text-lg">{error} {!sharedIds && 'Your saved stops are safe in this browser.'}</p>
        <button type="button" onClick={loadPins} className="btn btn-solid mt-5">
          Try again
        </button>
      </div>
    );
  }

  const stops = ids.map((id) => pins.find((pin) => pin.id === id)).filter((pin) => pin !== undefined);
  if (sharedIds && stops.length === 0) {
    return (
      <div className="mt-8 rounded-[28px] bg-mist p-7 md:p-12">
        <h2 className="title text-[28px] leading-tight md:text-[36px]">This link has no stops we know</h2>
        <p className="mt-3 max-w-[52ch] text-lg leading-7">
          It may have been cut short on the way. Ask for it again, or start from the map.
        </p>
        <Link href="/explore" className="btn btn-solid mt-7">
          Find landmarks
        </Link>
      </div>
    );
  }
  if (sharedIds) {
    const missing = sharedIds.length - stops.length;
    return (
      <>
        <section
          aria-label="Shared trip"
          className="mt-6 mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[24px] bg-plaque p-5 text-white md:px-8 md:py-6"
        >
          <div>
            <p className="title text-[24px] leading-tight md:text-[28px]">
              Shared walking trip · {stops.length} {stops.length === 1 ? 'stop' : 'stops'}
            </p>
            {0 < missing && (
              <p className="mt-1 leading-6">
                {missing} more {missing === 1 ? 'is' : 'are'} no longer on the map.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              addTripStops(stops.map((stop) => stop.id));
              router.push('/my-trip');
            }}
            className="btn on-photo bg-white text-plaque hover:bg-mist"
          >
            Save to My Trip
          </button>
        </section>
        <Itinerary name="Shared VerseMap trip" stops={stops} />
      </>
    );
  }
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
        <button type="button" onClick={() => copyTripLink(stops.map((stop) => stop.id))} className="btn btn-line">
          Copy trip link
        </button>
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
