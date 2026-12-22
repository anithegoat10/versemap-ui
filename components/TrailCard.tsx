import Link from 'next/link';
import type { Trail } from '../lib/discover';
import { describeSong } from '../lib/pinData';
import type { NormalizedPin } from '../lib/types';
import PinPicture from './PinPicture';

export function describeTrail(trail: Trail): string {
  return [trail.years, `${trail.stops.length} stops`, `${Math.max(1, Math.round(trail.distanceKm))} km`]
    .filter(Boolean)
    .join(', ');
}

export default function TrailCard({ trail, isWide = false }: { trail: Trail; isWide?: boolean }) {
  const shown = trail.stops.slice(0, isWide ? 4 : 3);
  const cover = trail.stops.find((stop) => stop.photoUrl) ?? trail.stops[0];
  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-[28px] bg-white ${isWide ? 'lg:col-span-2 lg:grid lg:grid-cols-[1.2fr_1fr]' : ''}`}
    >
      {/* The picture never sets the height: a square cover would stretch the card. */}
      <div className={`relative ${isWide ? 'aspect-[16/10] lg:aspect-auto lg:min-h-[440px]' : 'aspect-[16/9]'}`}>
        <PinPicture
          pin={cover}
          sizes={isWide ? '(width >= 64rem) 700px, 92vw' : '(width >= 64rem) 620px, 92vw'}
          className="absolute inset-0 size-full"
        />
      </div>
      <div className={`flex flex-1 flex-col p-6 ${isWide ? 'md:p-9' : 'md:p-8'}`}>
        <h3 className="title text-[28px] leading-[1.12] md:text-[34px]">
          <Link href={`/trails/${trail.slug}`} className="group-hover:text-plaque after:absolute after:inset-0">
            {trail.title}
          </Link>
        </h3>
        <p className="mt-2 text-muted">{describeTrail(trail)}</p>
        <ol className="mt-5 mb-6 flex flex-col gap-4">
          {shown.map((stop, index) => (
            <StopLine key={stop.id} stop={stop} position={index + 1} />
          ))}
        </ol>
        <p className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3">
          <span className="btn bg-mist text-plaque group-hover:bg-plaque group-hover:text-white">Start the trail</span>
          {shown.length < trail.stops.length && (
            <span className="text-muted">and {trail.stops.length - shown.length} more</span>
          )}
        </p>
      </div>
    </article>
  );
}

function StopLine({ stop, position }: { stop: NormalizedPin; position: number }) {
  return (
    <li className="flex items-center gap-3.5">
      <span className="grid size-7 flex-none place-items-center rounded-full bg-plaque text-sm font-semibold text-white">
        {position}
      </span>
      <PinPicture pin={stop} sizes="56px" className="size-14 flex-none rounded-xl" />
      <span className="min-w-0">
        <span className="line-clamp-2 leading-[1.35] font-semibold sm:line-clamp-1">{stop.name}</span>
        <span className="line-clamp-1 text-[15px] leading-6 text-muted">{describeSong(stop)}</span>
      </span>
    </li>
  );
}
