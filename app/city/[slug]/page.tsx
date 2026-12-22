import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DownIcon } from '../../../components/icons';
import LazyMap from '../../../components/LazyMap';
import PinCard from '../../../components/PinCard';
import PinPicture from '../../../components/PinPicture';
import PlayButton from '../../../components/PlayButton';
import TrailCard from '../../../components/TrailCard';
import { getPins } from '../../../lib/cachedPins';
import { toSlug } from '../../../lib/discover';
import { buildCityGuide, countPlaces, listCitySlugs, listNames } from '../../../lib/editorial-hubs';
import type { PinGroup } from '../../../lib/editorial-hubs';
import { describeSong } from '../../../lib/pinData';

type Props = PageProps<'/city/[slug]'>;

const SECTION_TITLE = 'title text-[34px] leading-tight md:text-[44px]';

async function getGuide(params: Props['params']) {
  return buildCityGuide(await getPins(), (await params).slug);
}

export async function generateStaticParams() {
  const slugs = listCitySlugs(await getPins());
  // Next.js needs at least one entry. This one leads to the not found page.
  return slugs.length === 0 ? [{ slug: 'none' }] : slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await getGuide(params);
  if (!guide) return { title: 'City not found' };
  const { city, pins, artists } = guide;
  const title = `${city.name} music guide`;
  const behind = 0 < artists.length ? ` behind songs by ${listNames(artists.map(({ name }) => name))}` : '';
  const description = `${countPlaces(pins.length)} in ${city.name}${behind}. See them by neighborhood and by decade, and play 30 seconds at each one.`;
  return { title, description, openGraph: { siteName: 'VerseMap', type: 'website', title, description } };
}

export default function CityPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <p role="status" className="page pt-10 text-lg text-muted md:pt-14">
          Loading this city
        </p>
      }
    >
      <City params={params} />
    </Suspense>
  );
}

async function City({ params }: Pick<Props, 'params'>) {
  const guide = await getGuide(params);
  if (!guide) notFound();
  const { city, pins, artists, years, neighborhoods, trails, decades } = guide;
  const elsewhere = pins.filter((pin) => !pin.neighborhood);
  const areas = 0 < elsewhere.length ? [...neighborhoods, { name: `Elsewhere in ${city.name}`, pins: elsewhere }] : neighborhoods;

  return (
    <article>
      <header className="page grid grid-cols-1 gap-x-16 gap-y-10 pt-8 md:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <h1 className="title text-[56px] leading-[0.98] md:text-[88px] xl:text-[112px]">{city.name}</h1>
          {0 < artists.length && (
            <p className="mt-6 max-w-[34ch] font-serif text-[22px] leading-[1.4] md:text-[26px]">
              The places behind songs by {listNames(artists.map(({ name }) => name))}.
            </p>
          )}
          <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-6">
            <Fact label="On the map">{countPlaces(pins.length)}</Fact>
            {years && <Fact label="Songs from">{years}</Fact>}
            {0 < neighborhoods.length && (
              <div className="col-span-2">
                <Fact label={neighborhoods.length === 1 ? 'Neighborhood' : 'Top neighborhoods'}>
                  {neighborhoods.slice(0, 3).map(({ name }) => name).join(', ')}
                </Fact>
              </div>
            )}
          </dl>
          <Link href={`/explore?city=${encodeURIComponent(city.name)}`} className="btn btn-solid mt-8">
            Explore on full map
          </Link>
        </div>
        <figure>
          <PinPicture
            pin={city.cover}
            isPriority
            sizes="(width >= 80rem) 608px, (width >= 64rem) 45vw, 92vw"
            className="aspect-[4/3] w-full rounded-[28px] lg:aspect-[5/6] lg:max-h-[640px]"
          />
          <figcaption className="mt-1 text-muted">
            <Link href={`/place/${city.cover.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-plaque">
              {city.cover.name}
            </Link>
          </figcaption>
        </figure>
      </header>

      {0 < neighborhoods.length && (
        <section className="page pt-20 md:pt-24">
          <h2 className={SECTION_TITLE}>By neighborhood</h2>
          <div className="mt-7 grid grid-cols-1 gap-x-14 gap-y-8 lg:grid-cols-2">
            <div className="border-b border-line">
              {areas.map((area, index) => (
                <Neighborhood key={area.name} area={area} isOpen={index === 0} />
              ))}
            </div>
            <div className="h-[380px] overflow-hidden rounded-[28px] bg-mist lg:sticky lg:top-[calc(var(--header)+24px)] lg:h-[560px]">
              <LazyMap label={`Map of ${countPlaces(pins.length)} in ${city.name}`} pins={pins} isEmbedded />
            </div>
          </div>
        </section>
      )}

      {0 < trails.length && (
        <section className="mt-20 bg-mist py-16 md:mt-24 md:py-20">
          <div className="page">
            <h2 className={SECTION_TITLE}>{trails.length === 1 ? 'A trail' : 'Trails'} in {city.name}</h2>
            <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
              {trails.map((trail, index) => (
                <TrailCard key={trail.slug} trail={trail} isWide={index === 0 && trails.length % 2 === 1} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="page pt-20 md:pt-24">
        <h2 className={SECTION_TITLE}>{city.name} through the decades</h2>
        <p className="mt-3 max-w-[56ch] text-lg leading-7 text-muted">
          In order of the song or album that each place belongs to.
        </p>
        {decades.map((decade) => (
          <div
            key={decade.name}
            className="mt-10 grid grid-cols-1 gap-x-10 gap-y-6 border-t border-line pt-8 lg:grid-cols-[200px_minmax(0,1fr)]"
          >
            <h3 className="title text-[34px] leading-none text-plaque md:text-[44px] lg:sticky lg:top-[calc(var(--header)+32px)] lg:self-start">
              {decade.name}
            </h3>
            <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
              {decade.pins.map((pin) => (
                <PinCard
                  key={pin.id}
                  pin={pin}
                  sizes="(width >= 80rem) 330px, (width >= 40rem) 45vw, 92vw"
                  note={pin.neighborhood ?? undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </section>

      {0 < artists.length && (
        <section className="page pt-20 md:pt-24">
          <h2 className={SECTION_TITLE}>Artists in {city.name}</h2>
          <ul className="mt-7 flex flex-wrap gap-3">
            {artists.map((artist) => (
              <li key={artist.name}>
                <Link
                  href={`/artist/${toSlug(artist.name)}`}
                  className="flex min-h-11 items-center gap-2 rounded-full bg-mist px-5 font-medium hover:text-plaque"
                >
                  {artist.name} <span className="font-normal text-muted">{artist.pins.length}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="title mt-1 text-[24px] leading-[1.2] md:text-[28px]">{children}</dd>
    </div>
  );
}

/** Opening one closes the others, which the shared `name` does without any script. */
function Neighborhood({ area, isOpen }: { area: PinGroup; isOpen: boolean }) {
  return (
    <details name="neighborhood" open={isOpen} className="group border-t border-line">
      <summary className="flex min-h-16 list-none items-center gap-4 py-3 hover:text-plaque [&::-webkit-details-marker]:hidden">
        <h3 className="title flex-1 text-[24px] leading-tight md:text-[28px]">{area.name}</h3>
        <span className="text-muted">{countPlaces(area.pins.length)}</span>
        <span className="transition-transform group-open:rotate-180">
          <DownIcon />
        </span>
      </summary>
      <ul className="flex flex-col gap-4 pt-1 pb-6">
        {area.pins.map((pin) => (
          <li key={pin.id} className="flex items-center gap-4">
            <PinPicture pin={pin} sizes="72px" className="size-[72px] flex-none rounded-2xl" />
            <div className="min-w-0 flex-1">
              <Link href={`/place/${pin.id}`} className="font-semibold hover:text-plaque">
                {pin.name}
              </Link>
              <p className="text-[15px] leading-6 text-muted">{describeSong(pin)}</p>
            </div>
            <PlayButton pin={pin} />
          </li>
        ))}
      </ul>
    </details>
  );
}
