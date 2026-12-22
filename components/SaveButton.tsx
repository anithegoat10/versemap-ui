'use client';

import { toggleTripStop, tripStore } from '../lib/trip';
import type { NormalizedPin } from '../lib/types';
import { HeartIcon } from './icons';

export default function SaveButton({ pin, isWide = false }: { pin: NormalizedPin; isWide?: boolean }) {
  const isSaved = tripStore.use((ids) => ids.includes(pin.id));

  if (isWide) {
    return (
      <button
        type="button"
        aria-pressed={isSaved}
        onClick={() => toggleTripStop(pin.id)}
        className={`btn ${isSaved ? 'btn-line text-plaque' : 'btn-solid'}`}
      >
        <HeartIcon filled={isSaved} />
        {isSaved ? 'Saved to My Trip' : 'Save to My Trip'}
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={isSaved}
      aria-label={`Save ${pin.name} to My Trip`}
      onClick={() => toggleTripStop(pin.id)}
      className="relative z-10 grid size-11 flex-none place-items-center on-photo rounded-full bg-white text-plaque transition-colors hover:bg-mist"
    >
      <HeartIcon size={22} filled={isSaved} />
    </button>
  );
}
