'use client';

import { audioStore, toggleAudio } from '../lib/audio';
import type { NormalizedPin } from '../lib/types';
import { PauseIcon, PlayIcon } from './icons';

interface PlayButtonProps {
  pin: NormalizedPin;
  size?: 'small' | 'large';
  isLight?: boolean;
}

export default function PlayButton({ pin, size = 'small', isLight = false }: PlayButtonProps) {
  const status = audioStore.use((state) => (state.pinId === pin.id ? state.status : 'idle'));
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

/** How far the preview has played. */
export function PlayProgress({ pinId }: { pinId: string }) {
  const time = audioStore.use((state) => (state.pinId === pinId ? Math.floor(state.time) : 0));
  const duration = audioStore.use((state) => (state.pinId === pinId ? Math.round(state.duration) : 30));
  return (
    <div className="flex items-center gap-3 text-[14px] leading-5 text-muted tabular-nums">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-plaque transition-[width] duration-300"
          style={{ width: `${Math.min(100, (time / duration) * 100)}%` }}
        />
      </div>
      <span>
        0:{String(time).padStart(2, '0')} of 0:{String(duration).padStart(2, '0')}
      </span>
    </div>
  );
}
