import type { NormalizedPin, PinDetails } from '../lib/types';
import PinPicture from './PinPicture';
import PlayButton, { Scrubber } from './PlayButton';

export default function AudioBar({ pin }: { pin: NormalizedPin & Partial<PinDetails> }) {
  const song = pin.songOrAlbum || pin.name;
  const search = encodeURIComponent(`${pin.artist} ${song}`);
  return (
    <section aria-label="Listen" className="rounded-[28px] bg-mist p-4 md:p-5">
      <div className="flex items-center gap-4">
        <PlayButton pin={pin} size="large" />
        <PinPicture
          pin={pin}
          show="cover"
          sizes="64px"
          className="size-16 flex-none rounded-lg"
          fallback={<span hidden />}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg leading-6 font-semibold">{song}</p>
          <p className="truncate text-muted">{pin.artist}</p>
        </div>
      </div>
      <div className="mt-3 px-1">
        <Scrubber pin={pin} />
      </div>
      {pin.lyricExcerpt && (
        <blockquote className="mt-5 px-2 font-serif text-[21px] leading-[1.4]">{pin.lyricExcerpt}</blockquote>
      )}
      <p className="mt-3 flex flex-wrap items-center gap-x-5 px-2">
        {pin.verseTimestamp && <span className="py-2">Listen for the verse at {pin.verseTimestamp}</span>}
        <a
          href={`https://www.youtube.com/results?search_query=${search}`}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center font-semibold text-plaque underline underline-offset-4"
        >
          Find the full song on YouTube
        </a>
      </p>
    </section>
  );
}
