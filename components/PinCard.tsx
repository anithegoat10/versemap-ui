import Link from 'next/link';
import { describeSong } from '../lib/pinData';
import type { NormalizedPin } from '../lib/types';
import PinPicture from './PinPicture';
import PlayButton from './PlayButton';
import SaveButton from './SaveButton';

interface PinCardProps {
  pin: NormalizedPin;
  sizes: string;
  isActive?: boolean;
  isPriority?: boolean;
  /** Replaces the city, for example "0.8 km away". */
  note?: string;
  onHover?: (id: string | null) => void;
}

export default function PinCard({ pin, sizes, isActive = false, isPriority, note, onHover }: PinCardProps) {
  return (
    <article
      className="group relative"
      onMouseEnter={onHover && (() => onHover(pin.id))}
      onMouseLeave={onHover && (() => onHover(null))}
      onFocus={onHover && (() => onHover(pin.id))}
      onBlur={onHover && (() => onHover(null))}
    >
      <div
        className={`relative aspect-[4/3] rounded-[20px] ${isActive ? 'outline-[3px] outline-offset-[3px] outline-plaque outline-solid' : ''}`}
      >
        <div className="size-full overflow-hidden rounded-[20px]">
          <PinPicture
            pin={pin}
            sizes={sizes}
            isPriority={isPriority}
            className="size-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          />
        </div>
        <div className="absolute inset-x-3 top-3 flex justify-end">
          <SaveButton pin={pin} />
        </div>
        <div className="absolute inset-x-3 bottom-3 flex justify-end">
          <PlayButton pin={pin} isLight />
        </div>
      </div>
      <h3 className="title mt-3.5 text-[22px] leading-[27px]">
        <Link href={`/place/${pin.id}`} className="group-hover:text-plaque after:absolute after:inset-0">
          {pin.name}
        </Link>
      </h3>
      <p className="mt-1 leading-6 text-muted">{describeSong(pin)}</p>
      <StatusLine pin={pin} note={note} />
    </article>
  );
}

export function StatusLine({ pin, note }: { pin: NormalizedPin; note?: string }) {
  const place = note ?? (pin.city ? `${pin.visitorStatus ? 'in ' : ''}${pin.city}` : null);
  if (!pin.visitorStatus && !place) return null;
  return (
    <p className="mt-1 text-[15px] leading-6 text-muted">
      {pin.visitorStatus && (
        <span className="font-semibold text-plaque">
          {pin.visitorStatus}
          {note && ','}
        </span>
      )}{' '}
      {place}
    </p>
  );
}
