import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AudioBar from '../../../components/AudioBar';
import LazyMap from '../../../components/LazyMap';
import PinCard from '../../../components/PinCard';
import PlaceBand from '../../../components/PlaceBand';
import SaveButton from '../../../components/SaveButton';
import { getPin, getPins } from '../../../lib/cachedPins';
import { artistHref, cityHref, listNearby, photosFirst } from '../../../lib/discover';
import { buildPlaceJsonLd, toScript } from '../../../lib/jsonLd';
import { describeSong, getAddress } from '../../../lib/pinData';
import { buildGoogleMapsUrl, estimateLegTravelMinutes } from '../../../lib/routing';
import { listAround } from '../../../lib/venues';

const PREBUILT = 100;
const RELATED = 4;
/** The padding only makes it easier to tap. */
const QUIET_LINK = 'py-2.5 underline decoration-line decoration-2 underline-offset-4 hover:text-plaque hover:decoration-plaque';

export async function generateStaticParams() {
  const pins = photosFirst(await getPins()).slice(0, PREBUILT);
  // Next.js needs at least one entry. This one leads to the not found page.
  return pins.length === 0 ? [{ id: 'none' }] : pins.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<'/place/[id]'>): Promise<Metadata> {
  const pin = await getPin((await params).id);
  if (!pin) return { title: 'Landmark not found' };
  const title = `${pin.name}, ${pin.artist}`;
  const description = (pin.story ?? describeSong(pin)).slice(0, 200);
  return {
    title,
    description,
    // The picture comes from opengraph-image.tsx. Naming one here would replace it.
    openGraph: { siteName: 'VerseMap', type: 'article', title, description, url: `/place/${pin.id}` },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default function PlacePage({ params }: PageProps<'/place/[id]'>) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="animate-pulse">
          <p role="status" className="sr-only">
            Loading this landmark
          </p>
          <div className="h-[300px] bg-mist md:h-[420px] lg:h-[540px]" />
          <div className="page pt-10">
            <div className="h-14 max-w-xl rounded-xl bg-mist" />
          </div>
        </div>
      }
    >
      <Place params={params} />
    </Suspense>
  );
}

async function Place({ params }: Pick<PageProps<'/place/[id]'>, 'params'>) {
  const { id } = await params;
  const [pin, pins] = await Promise.all([getPin(id), getPins()]);
  if (!pin) notFound();

  const around = listAround(pins, pin);
  const { here } = around;
  const walk = around.walk.slice(0, RELATED);
  // Out in the country nothing is within a walk, so the nearest places by car take its place.
  const nearby =
    walk.length === 0
      ? listNearby(pins, pin, RELATED + here.length).filter((item) => !here.some((other) => other.pin === item.pin))
      : [];
  const nearbyIds = new Set([...here, ...walk, ...nearby].map((item) => item.pin.id));
  const more = photosFirst(
    pins.filter((other) => other.artist === pin.artist && other.id !== pin.id && !nearbyIds.has(other.id))
  ).slice(0, RELATED);
  const address = getAddress(pin);

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toScript(buildPlaceJsonLd(pin)) }} />
      <PlaceBand pin={pin} />

      <div className="page">
        <header className="grid grid-cols-1 gap-x-16 gap-y-8 pt-8 md:pt-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-end">
          <div>
            <h1 className="title text-[40px] leading-[1.06] md:text-[56px] xl:text-[68px]">{pin.name}</h1>
            <p className="mt-4 text-lg leading-7 md:text-xl">
              <Link href={artistHref(pin.artist)} className={`font-semibold ${QUIET_LINK}`}>
                {pin.artist}
              </Link>
              {pin.songOrAlbum && `, ${pin.songOrAlbum}`}
              {pin.releaseYear && `, ${pin.releaseYear}`}
            </p>
            {(pin.visitorStatus || pin.city) && (
              <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                {pin.visitorStatus && (
                  <span className="rounded-full bg-mist px-4 py-2 font-semibold text-plaque">{pin.visitorStatus}</span>
                )}
                {pin.city && (
                  <span className="text-muted">
                    <Link href={cityHref(pin.city)} className={QUIET_LINK}>
                      {pin.city}
                    </Link>
                    {pin.country && `, ${pin.country}`}
                  </span>
                )}
              </p>
            )}
          </div>
          <AudioBar pin={pin} />
        </header>

        <div className="mt-12 grid grid-cols-1 gap-x-16 gap-y-12 border-t border-line pt-12 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
          <div className="max-w-[44rem]">
            <h2 className="title text-[30px] leading-tight md:text-[36px]">The story</h2>
            <div className="mt-5 flex flex-col gap-5 font-serif text-[20px] leading-[1.6] md:text-[21px]">
              {pin.story ? (
                pin.story.split(/\n+/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)
              ) : (
                <p>We have the place and the song, but its story is not written yet.</p>
              )}
            </div>
            {pin.visitorTip && (
              <div className="mt-10 rounded-[24px] bg-mist p-6 md:p-8">
                <h2 className="title text-[26px] leading-tight">Before you go</h2>
                <p className="mt-3 text-lg leading-[1.6]">{pin.visitorTip}</p>
              </div>
            )}
          </div>

          <aside aria-label="Location">
            <div className="h-[300px] overflow-hidden rounded-[24px] bg-mist">
              <LazyMap label={`Map showing ${pin.name}`} pins={[pin]} activeId={pin.id} isEmbedded />
            </div>
            {0 < address.length && (
              <address className="mt-5 text-lg leading-7 not-italic">
                {address.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
            )}
            {pin.isApproximate && (
              <p className="mt-2 leading-6 text-muted">
                The pin marks the neighbourhood. We do not have the exact door.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <SaveButton pin={pin} isWide />
              <a href={buildGoogleMapsUrl(pin)} target="_blank" rel="noreferrer" className="btn btn-line">
                Open in Maps
              </a>
            </div>
            <p className="mt-4 text-[15px] leading-6 text-muted">
              <Link href={`/suggest?pin=${pin.id}`} className={QUIET_LINK}>
                Spot an error?
              </Link>
            </p>
          </aside>
        </div>

        {0 < here.length && (
          <Related title="Also recorded or played here">
            {here.map((item) => (
              <PinCard key={item.pin.id} pin={item.pin} sizes={RELATED_SIZES} note={describeDistance(item.distanceKm)} />
            ))}
          </Related>
        )}
        {0 < walk.length && (
          <Related title="A short walk away">
            {walk.map((item) => (
              <PinCard key={item.pin.id} pin={item.pin} sizes={RELATED_SIZES} note={describeWalk(item.distanceKm)} />
            ))}
          </Related>
        )}
        {0 < nearby.length && (
          <Related title="Nearby landmarks">
            {nearby.map((item) => (
              <PinCard key={item.pin.id} pin={item.pin} sizes={RELATED_SIZES} note={describeDistance(item.distanceKm)} />
            ))}
          </Related>
        )}
        {0 < more.length && (
          <Related title={`More by ${pin.artist}`}>
            {more.map((other) => (
              <PinCard key={other.id} pin={other} sizes={RELATED_SIZES} />
            ))}
          </Related>
        )}
      </div>
    </article>
  );
}

const RELATED_SIZES = '(width >= 80rem) 300px, (width >= 48rem) 42vw, 78vw';

function Related({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pt-20">
      <h2 className="title text-[30px] leading-tight md:text-[36px]">{title}</h2>
      <div className="shelf mt-6 auto-cols-[78%] md:auto-cols-[42%] xl:mx-0 xl:grid-flow-row xl:grid-cols-4 xl:gap-6 xl:overflow-visible xl:px-0">
        {children}
      </div>
    </section>
  );
}

function describeDistance(km: number): string {
  if (km < 0.01) return 'at this address';
  if (km < 0.05) return 'next door';
  return km < 1 ? `${Math.round(km * 20) * 50} m away` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}

/** The distance is a straight line, so the time is a little short. */
function describeWalk(km: number): string {
  return `${describeDistance(km)}, about ${Math.max(1, estimateLegTravelMinutes(km, 'WALKING'))} min on foot`;
}
