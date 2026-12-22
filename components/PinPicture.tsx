'use client';

import { useEffect, useState } from 'react';
import { findPinMedia, resizePhoto } from '../lib/pinData';
import type { NormalizedPin } from '../lib/types';

const foundCovers = new Map<string, Promise<string | null>>();

/** The stored cover, or one from Apple Music when none is stored. Undefined while still looking. */
function useCover(pin: NormalizedPin, isWanted: boolean): string | null | undefined {
  const [found, setFound] = useState<string | null>();

  useEffect(() => {
    if (pin.coverUrl || !isWanted) return;
    let isCurrent = true;
    // shortcut: one Apple lookup per card without a picture, and Apple allows about 20 a minute; store covers in Supabase if many pins lack one
    const lookup = foundCovers.get(pin.id) ?? findPinMedia(pin).then((media) => media.cover);
    foundCovers.set(pin.id, lookup);
    lookup.then((cover) => {
      if (isCurrent) setFound(cover);
    });
    return () => {
      isCurrent = false;
    };
  }, [pin, isWanted]);

  return isWanted ? (pin.coverUrl ?? found) : null;
}

/** A blue plaque with the landmark's own words, for when there is no picture at all. */
export function Plaque({ pin, className = '' }: { pin: NormalizedPin; className?: string }) {
  return (
    <div className={`@container aspect-square rounded-full bg-plaque p-[3.5%] text-white ${className}`}>
      {/* In a thumbnail only the year is large enough to read. */}
      <div className="flex size-full flex-col items-center justify-center gap-[3cqw] rounded-full border-[length:max(1.5px,1.2cqw)] border-white px-[4cqw] text-center @min-[130px]:px-[13cqw]">
        <span className="title line-clamp-2 text-[10.5cqw] leading-[1.1] @max-[130px]:hidden">{pin.artist}</span>
        <span className="line-clamp-3 text-[6.4cqw] leading-[1.3] font-medium @max-[130px]:hidden">{pin.name}</span>
        {pin.releaseYear && (
          <span className="title text-[27cqw] leading-none @min-[130px]:text-[9cqw]">{pin.releaseYear}</span>
        )}
      </div>
    </div>
  );
}

interface PinPictureProps {
  pin: NormalizedPin;
  /** By default the place, then the album cover. The others show only that one. */
  show?: 'either' | 'photo' | 'cover';
  sizes: string;
  isPriority?: boolean;
  className?: string;
  /** Used instead of a plaque when nothing can be shown. */
  fallback?: React.ReactNode;
  /** Called when the photo of the place turns out to be missing. */
  onPhotoMissing?: () => void;
}

export default function PinPicture({
  pin,
  show = 'either',
  sizes,
  isPriority = false,
  className = '',
  fallback,
  onPhotoMissing,
}: PinPictureProps) {
  const [failed, setFailed] = useState<string[]>([]);
  const photo = show === 'cover' ? null : pin.photoUrl;
  const photoWorks = photo !== null && !failed.includes(photo);
  const cover = useCover(pin, show !== 'photo' && !photoWorks);

  const resized = photo ? resizePhoto(photo, 960) : null;
  const src = [resized, photo, cover].find((url) => url && !failed.includes(url));
  if (!src && cover === undefined) return <div aria-hidden="true" className={`bg-mist ${className}`} />;
  if (!src) {
    return (
      fallback ?? (
        <div className={`grid place-items-center overflow-hidden bg-mist ${className}`}>
          <Plaque pin={pin} className="h-[82%]" />
        </div>
      )
    );
  }

  const isCover = src === cover;
  const markFailed = () => {
    setFailed((urls) => [...urls, src]);
    if (src === photo) onPhotoMissing?.();
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element -- photo hosts are open-ended, and Apple and Wikimedia already serve resized files
    <img
      key={src}
      ref={(image) => {
        // An image can fail before React is listening.
        if (image?.complete && image.naturalWidth === 0) markFailed();
      }}
      src={src}
      srcSet={
        photo && src === resized
          ? ([500, 960, 1280] as const).map((width) => `${resizePhoto(photo, width)} ${width}w`).join(', ')
          : undefined
      }
      sizes={sizes}
      alt={isCover ? `Album cover for ${pin.songOrAlbum || pin.name} by ${pin.artist}` : `Photo of ${pin.name}`}
      loading={isPriority ? 'eager' : 'lazy'}
      fetchPriority={isPriority ? 'high' : undefined}
      decoding="async"
      onError={markFailed}
      className={`object-cover ${className}`}
    />
  );
}
