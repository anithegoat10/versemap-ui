'use client';

import { audioStore, seekAudio, toggleAudio } from '../lib/audio';
import type { NormalizedPin } from '../lib/types';
import { PauseIcon, PlayIcon } from './icons';

interface PlayButtonProps {
  pin: NormalizedPin;
  size?: 'small' | 'large';
  isLight?: boolean;
}

export default function PlayButton({ pin, size = 'small', isLight = false }: PlayButtonProps) {
  const status = audioStore.use((state) => (state.pin?.id === pin.id ? state.status : 'idle'));
  const song = pin.songOrAlbum || pin.name;
  const isPlaying = status === 'playing';

  return (
    <button
      type="button"
      aria-label={isPlaying ? `Pause ${song}` : `Play 30 seconds of ${song}`}
      aria-busy={status === 'loading'}
      onClick={() => toggleAudio(pin)}
      className={`relative z-10 grid flex-none place-items-center rounded-full transition-colors ${
        size === 'large' ? 'size-14' : 'size-11'
      } ${isLight ? 'on-photo bg-white text-plaque hover:bg-mist' : 'bg-plaque text-white hover:bg-plaque-dark'}`}
    >
      {status === 'loading' ? (
        <span className="size-5 animate-spin rounded-full border-[3px] border-current border-r-transparent" />
      ) : isPlaying ? (
        <PauseIcon size={size === 'large' ? 26 : 20} />
      ) : (
        <PlayIcon size={size === 'large' ? 26 : 20} />
      )}
    </button>
  );
}

/** How far the preview has played. Drag it, or use the arrow keys, to move. */
export function Scrubber({ pin }: { pin: NormalizedPin }) {
  const time = audioStore.use((state) => (state.pin?.id === pin.id ? state.time : 0));
  const duration = audioStore.use((state) => (state.pin?.id === pin.id ? state.duration : 30));
  const canSeek = audioStore.use(
    (state) => state.pin?.id === pin.id && (state.status === 'playing' || state.status === 'paused')
  );
  const clock = `0:${String(Math.floor(time)).padStart(2, '0')} of 0:${String(Math.round(duration)).padStart(2, '0')}`;
  return (
    <div className="flex items-center gap-3 text-[14px] leading-5 text-muted tabular-nums">
      <input
        type="range"
        aria-label={`Position in ${pin.songOrAlbum || pin.name}`}
        aria-valuetext={clock}
        min={0}
        max={duration}
        step={0.1}
        value={Math.min(time, duration)}
        disabled={!canSeek}
        onChange={(event) => seekAudio(Number(event.target.value))}
        className="scrubber min-w-0 flex-1"
        style={{ '--played': `${(Math.min(time, duration) / duration) * 100}%` } as React.CSSProperties}
      />
      <span className="flex-none">{clock}</span>
    </div>
  );
}
