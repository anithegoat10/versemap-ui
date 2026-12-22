'use client';

import { useState } from 'react';
import Link from 'next/link';
import { audioStore, stopAudio } from '../lib/audio';
import type { NormalizedPin } from '../lib/types';
import { CloseIcon } from './icons';
import PinPicture from './PinPicture';
import PlayButton, { Scrubber } from './PlayButton';

/** The preview that is playing, on every page. Mounted once in the layout. */
export default function MiniPlayer() {
  const pin = audioStore.use((state) => state.pin);
  // Keeps the last song on the bar while it slides away.
  const [shown, setShown] = useState<NormalizedPin | null>(null);
  if (pin && pin !== shown) setShown(pin);

  return (
    <section
      aria-label="Now playing"
      inert={!pin}
      data-open={pin !== null}
      className="mini-player fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-[600px] items-center gap-3 rounded-[24px] bg-white p-2.5 pr-1.5 shadow-float md:bottom-5"
    >
      {shown && (
        <>
          <PlayButton pin={shown} />
          {/* The place and the record side by side, as on the landmark page. */}
          <div className="flex flex-none overflow-hidden rounded-xl">
            <PinPicture
              key={`photo-${shown.id}`}
              pin={shown}
              show="photo"
              sizes="56px"
              className="hidden size-14 sm:block"
              fallback={<span hidden />}
            />
            <PinPicture key={shown.id} pin={shown} show="cover" sizes="56px" className="size-14" fallback={<span hidden />} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate leading-6">
              <span className="font-semibold">{shown.songOrAlbum || shown.artist}</span>
              {shown.songOrAlbum && <span className="text-muted max-sm:hidden">, {shown.artist}</span>}
            </p>
            <Link
              href={`/place/${shown.id}`}
              className="relative block truncate text-[15px] leading-5 text-plaque underline underline-offset-[3px] after:absolute after:-inset-y-3 after:inset-x-0"
            >
              {shown.name}
            </Link>
            {/* On a phone the clock would leave too little of the line to drag. */}
            <div className="max-sm:[&_span]:hidden">
              <Scrubber pin={shown} />
            </div>
          </div>
          <button
            type="button"
            aria-label="Stop and close the player"
            onClick={stopAudio}
            className="grid size-11 flex-none place-items-center self-start rounded-full text-muted hover:bg-mist"
          >
            <CloseIcon />
          </button>
        </>
      )}
    </section>
  );
}
