'use client';

import { useState } from 'react';
import type { NormalizedPin } from '../lib/types';
import PinPicture, { Plaque } from './PinPicture';

/** The place and the record side by side, like an open gatefold sleeve. */
export default function PlaceBand({ pin }: { pin: NormalizedPin }) {
  const [hasPhoto, setHasPhoto] = useState(pin.photoUrl !== null);
  return (
    <div>
      <div className="grid grid-cols-1 bg-mist md:grid-cols-[minmax(0,1fr)_auto]">
        <PinPicture
          pin={pin}
          show="photo"
          isPriority
          sizes="(width >= 64rem) 62vw, 100vw"
          className="aspect-[4/3] w-full md:aspect-auto md:h-[420px] lg:h-[540px]"
          onPhotoMissing={() => setHasPhoto(false)}
          fallback={
            <div
              className={`h-[300px] place-items-center md:grid md:h-[420px] lg:h-[540px] ${pin.coverUrl ? 'hidden' : 'grid'}`}
            >
              <Plaque pin={pin} className="h-[78%]" />
            </div>
          }
        />
        {/* On a phone the cover takes the photo's place, or waits in the audio bar below. */}
        <PinPicture
          pin={pin}
          show="cover"
          isPriority
          sizes="(width >= 64rem) 540px, (width >= 48rem) 420px, 100vw"
          className={`aspect-square h-full md:block md:h-[420px] md:w-auto lg:h-[540px] ${hasPhoto || !pin.coverUrl ? 'hidden' : 'max-md:w-full'}`}
          fallback={<span hidden />}
        />
      </div>
      {hasPhoto && pin.photoCredit && (
        <p className="page pt-3 text-sm leading-5 text-muted">
          Photo:{' '}
          {pin.photoCredit.url ? (
            <a href={pin.photoCredit.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              {pin.photoCredit.text}
            </a>
          ) : (
            pin.photoCredit.text
          )}
        </p>
      )}
    </div>
  );
}
