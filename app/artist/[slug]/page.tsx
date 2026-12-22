import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import LazyMap from '../../../components/LazyMap';
import { StatusLine } from '../../../components/PinCard';
import PinPicture from '../../../components/PinPicture';
import PlayButton from '../../../components/PlayButton';
import SaveButton from '../../../components/SaveButton';
import { getPins } from '../../../lib/cachedPins';
import { toSlug } from '../../../lib/discover';
import { buildArtistDossier, countPlaces, listArtistSlugs, listNames } from '../../../lib/editorial-hubs';
import type { NormalizedPin, PinCategory } from '../../../lib/types';

type Props = PageProps<'/artist/[slug]'>;

const SECTION_TITLE = 'title text-[34px] leading-tight md:text-[44px]';

/** One landmark each, unlike the plural filter names in CATEGORY_LABELS. */
const KIND: Record<PinCategory, string> = {
  RECORDING_STUDIO: 'Recording studio',
  HISTORIC_VENUE: 'Venue or studio',
  ALBUM_COVER: 'Album cover',
  LYRIC_MENTION: 'In the lyrics',
  TRIBUTE_MURAL: 'Mural or tribute',
  PLAQUE_TRIBUTE: 'Plaque or tribute',
};

async function getDossier(params: Props['params']) {
  return buildArtistDossier(await getPins(), (await params).slug);
}

export async function generateStaticParams() {
  const slugs = listArtistSlugs(await getPins());
  // Next.js needs at least one entry. This one leads to the not found page.
  return slugs.length === 0 ? [{ slug: 'none' }] : slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const dossier = await getDossier(params);
  if (!dossier) return { title: 'Artist not found' };
  const { name, pins, cities } = dossier;
  const title = `${name}, mapped`;
  const where = 0 < cities.length ? ` in ${listNames(cities.map((city) => city.name))}` : '';
  const description = `${countPlaces(pins.length)} from the songs and career of ${name}${where}. Studios, stages, album covers and plaques, with 30 seconds of music at each one.`;
  return { title, description, openGraph: { siteName: 'VerseMap', type: 'website', title, description } };
}

export default function ArtistPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <p role="status" className="page pt-10 text-lg text-muted md:pt-14">
          Loading this artist
        </p>
      }
    >
      <Artist params={params} />
    </Suspense>
  );
}

async function Artist({ params }: Pick<Props, 'params'>) {
  const dossier = await getDossier(params);
  if (!dossier) notFound();
  const { name, pins, lead, years, cities, decades } = dossier;
  const query = encodeURIComponent(name);

  return (
    <article>
      <header className="bg-mist">
        <div className="page grid grid-cols-1 gap-x-16 gap-y-10 py-10 md:py-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center">
          <div>
            <h1 className="title text-[52px] leading-[1] md:text-[84px] xl:text-[104px]">{name}</h1>
            <p className="mt-6 max-w-[36ch] font-serif text-[22px] leading-[1.4] md:text-[26px]">
              {countPlaces(pins.length)}
              {0 < cities.length && ` in ${cities.length === 1 ? cities[0].name : `${cities.length} cities`}`}
              {years && `, with music from ${years}`}.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {/* shortcut: the trail builder does not read `artist` yet, so the visitor picks the artist there; remove the hint below once it does */}
              <Link href={`/trails?artist=${query}#build`} className="btn btn-solid">
                Build a trail for this artist
              </Link>
              <Link href={`/explore?artist=${query}`} className="btn btn-line">
                See every place on the map
              </Link>
            </div>
            <p className="mt-4 max-w-[46ch] text-muted">
              In the trail builder, pick {name}, where you start and how long you have.
            </p>
          </div>
          <figure>
            <PinPicture
              pin={lead}
              isPriority
              sizes="(width >= 80rem) 540px, (width >= 64rem) 40vw, 92vw"
              className="aspect-[4/3] w-full rounded-[28px] lg:aspect-square"
            />
            <figcaption className="mt-1 text-muted">
              <Link href={`/place/${lead.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-plaque">
                {lead.name}
              </Link>
            </figcaption>
          </figure>
        </div>
      </header>

      {0 < cities.length && (
        <section className="page pt-16 md:pt-24">
          <h2 className={SECTION_TITLE}>Cities on the map</h2>
          <div className="mt-7 grid grid-cols-1 gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <ul className="self-start border-b border-line">
              {cities.map((city) => (
                <li key={city.name}>
                  <Link
                    href={`/city/${toSlug(city.name)}`}
                    className="flex min-h-14 items-center justify-between gap-4 border-t border-line py-2 hover:text-plaque"
                  >
                    <span className="title text-[24px] leading-tight md:text-[28px]">{city.name}</span>
                    <span className="flex-none text-muted">{countPlaces(city.count)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="h-[380px] overflow-hidden rounded-[28px] bg-mist lg:h-[520px]">
              <LazyMap label={`Map of ${countPlaces(pins.length)} for ${name}`} pins={pins} isEmbedded />
            </div>
          </div>
        </section>
      )}

      <section className="page pt-20 md:pt-24">
        <h2 className={SECTION_TITLE}>A career in places</h2>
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
            <ol className="flex flex-col gap-8">
              {decade.pins.map((pin) => (
                <Stop key={pin.id} pin={pin} />
              ))}
            </ol>
          </div>
        ))}
      </section>
    </article>
  );
}

function Stop({ pin }: { pin: NormalizedPin }) {
  return (
    <li className="grid grid-cols-[104px_minmax(0,1fr)] gap-x-4 gap-y-3 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-x-7">
      <PinPicture pin={pin} sizes="(width >= 40rem) 200px, 104px" className="aspect-square w-full self-start rounded-[20px]" />
      <div className="min-w-0">
        <p className="text-[15px] leading-6 text-muted">{KIND[pin.category]}</p>
        <h4 className="title text-[22px] leading-[1.2] md:text-[28px]">
          <Link href={`/place/${pin.id}`} className="hover:text-plaque">
            {pin.name}
          </Link>
        </h4>
        <p className="mt-1 leading-6">{[pin.songOrAlbum, pin.releaseYear].filter(Boolean).join(', ')}</p>
        <StatusLine pin={pin} />
        <div className="mt-3 flex gap-2">
          <PlayButton pin={pin} />
          <SaveButton pin={pin} />
        </div>
      </div>
    </li>
  );
}
