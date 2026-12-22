'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { audioStore } from '../lib/audio';
import type { NormalizedPin } from '../lib/types';
import { PauseIcon, PlayIcon } from './icons';
import PinPicture, { Plaque } from './PinPicture';
import PlayButton from './PlayButton';

const TURN_MS = 9000;

/** One landmark at a time. Holds still while you point at it, focus it or listen to it. */
export default function FeaturedLandmark({ pins }: { pins: NormalizedPin[] }) {
  const [index, setIndex] = useState(0);
  const [isStopped, setIsStopped] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const isListening = audioStore.use((state) => state.status !== 'idle');
  const pin = pins[index % pins.length];
  const isTurning = 1 < pins.length && !isStopped && !isHeld && !isListening;

  useEffect(() => {
    if (!isTurning || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % pins.length), TURN_MS);
    return () => clearInterval(timer);
  }, [isTurning, pins.length]);

  return (
    <section
      aria-label="Featured landmark"
      onMouseEnter={() => setIsHeld(true)}
      onMouseLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
    >
      <div className="relative">
        <PinPicture
          key={pin.id}
          pin={pin}
          isPriority
          sizes="(width >= 64rem) 660px, 92vw"
          className="aspect-[5/4] w-full rounded-[28px] md:aspect-[16/10] lg:aspect-auto lg:h-[484px]"
        />
        <Link
          href={`/place/${pin.id}`}
          aria-label={`Read the story of ${pin.name}`}
          className="absolute -bottom-8 left-3 w-[150px] rounded-full transition-transform duration-200 hover:scale-[1.03] md:w-[210px] lg:-bottom-9 lg:-left-20 lg:w-[256px]"
        >
          <Plaque pin={pin} />
        </Link>
        <div className="absolute right-4 bottom-4 hidden max-w-[62%] items-center gap-3.5 rounded-[40px] bg-white py-2.5 pr-7 pl-2.5 md:flex">
          <Hook pin={pin} />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1">
        {pins.length === 1 ? null : (
          <>
            {pins.map((option, position) => (
              <button
                key={option.id}
                type="button"
                aria-label={`Show ${option.name}`}
                aria-current={option === pin}
                onClick={() => setIndex(position)}
                className="group grid h-11 w-6 place-items-center"
              >
                <span className="size-2.5 rounded-full bg-line group-hover:bg-muted group-aria-current:bg-plaque" />
              </button>
            ))}
            <button
              type="button"
              aria-label={isStopped ? 'Change the landmark automatically' : 'Stop changing the landmark'}
              onClick={() => setIsStopped(!isStopped)}
              className="ml-1 grid size-11 place-items-center rounded-full text-muted hover:bg-mist"
            >
              {isStopped ? <PlayIcon size={18} /> : <PauseIcon size={18} />}
            </button>
          </>
        )}
      </div>
      <div className="mt-4 flex items-center gap-3.5 rounded-[40px] bg-mist py-2.5 pr-6 pl-2.5 md:hidden">
        <Hook pin={pin} />
      </div>
    </section>
  );
}

function Hook({ pin }: { pin: NormalizedPin }) {
  return (
    <>
      <PlayButton pin={pin} size="large" />
      <PinPicture
        key={pin.id}
        pin={pin}
        show="cover"
        sizes="56px"
        className="size-14 flex-none rounded-md"
        fallback={<span hidden />}
      />
      <div className="min-w-0">
        <p className="truncate leading-6 font-semibold">{pin.songOrAlbum || pin.name}</p>
        <p className="truncate text-sm leading-5 text-muted">Play 30 seconds</p>
      </div>
    </>
  );
}
