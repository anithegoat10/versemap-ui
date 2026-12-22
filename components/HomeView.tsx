'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { buildHome } from '../lib/discover';
import type { HomeData } from '../lib/discover';
import { pinStore } from '../lib/pinStore';
import { spotifyStore } from '../lib/spotify';
import FeaturedLandmark from './FeaturedLandmark';
import PinCard from './PinCard';
import PinPicture from './PinPicture';
import SearchPill from './SearchPill';
import SpotifyButton, { PickArtistsLink } from './SpotifyButton';
import TrailCard from './TrailCard';

const CIRCLES = 4;
const CITY_PILLS = 8;

const HERO_ACTION = 'btn-line min-h-14 whitespace-nowrap xl:min-h-20 xl:rounded-[40px] xl:px-6';

/** Drawn on the server from cached pins, then kept current by Realtime. */
export default function HomeView({ initial }: { initial: HomeData }) {
  const pins = pinStore.use((state) => state.pins);
  const home = useMemo(() => (pins.length === 0 ? initial : buildHome(pins, initial.featured)), [pins, initial]);

  return (
    <>
      <section className="page grid grid-cols-1 gap-x-12 gap-y-9 pt-8 md:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)] lg:gap-y-16">
        <div className="lg:pt-10 xl:pt-12">
          <h1 className="title text-[44px] leading-[1.03] md:text-[64px] xl:text-[80px]">
            Stand where the song happened
          </h1>
          <p className="mt-5 max-w-[30rem] text-lg leading-7 text-muted md:mt-7 md:text-xl md:leading-[30px]">
            Studios, streets and stages from real songs. Read the story, play 30 seconds, then plan the walk.
          </p>
        </div>
        <div className="flex flex-col gap-4 lg:order-last lg:col-span-2 xl:flex-row xl:gap-3">
          <SearchPill cities={home.cities} artists={home.artists} />
          <div className="flex flex-col gap-3 sm:flex-row sm:*:flex-1 xl:*:flex-none">
            <SpotifyButton className={HERO_ACTION} />
            <PickArtistsLink className={HERO_ACTION} />
          </div>
        </div>
        {0 < home.featured.length && <FeaturedLandmark pins={home.featured} />}
      </section>

      {0 < home.cities.length && (
        <section className="page pt-20 md:pt-24">
          <h2 className="title text-[34px] leading-tight md:text-[44px]">Music cities</h2>
          <ul className="mt-7 grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-4 md:gap-8">
            {home.cities.slice(0, CIRCLES).map((city) => (
              <li key={city.name}>
                <Link href={cityHref(city.name)} className="group flex flex-col items-center text-center">
                  <PinPicture
                    pin={city.cover}
                    sizes="(width >= 48rem) 264px, 45vw"
                    className="aspect-square w-full max-w-[264px] rounded-full"
                  />
                  <span className="title mt-4 text-[26px] leading-8 group-hover:text-plaque">{city.name}</span>
                  <span className="text-muted">{countPlaces(city.count)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {CIRCLES < home.cities.length && (
            <ul className="mt-9 flex flex-wrap gap-3 md:justify-center">
              {home.cities.slice(CIRCLES, CIRCLES + CITY_PILLS).map((city) => (
                <li key={city.name}>
                  <Link
                    href={cityHref(city.name)}
                    className="flex min-h-11 items-center gap-2 rounded-full bg-mist px-5 font-medium hover:text-plaque"
                  >
                    {city.name} <span className="font-normal text-muted">{city.count}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/explore" className="flex min-h-11 items-center px-2 font-semibold text-plaque underline underline-offset-4">
                  See all cities
                </Link>
              </li>
            </ul>
          )}
        </section>
      )}

      {0 < home.trails.length && (
        <section className="mt-20 bg-mist py-16 md:mt-24 md:py-20">
          <div className="page">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
              <h2 className="title text-[34px] leading-tight md:text-[44px]">Listening trails</h2>
              <Link href="/trails" className="flex min-h-11 items-center font-semibold text-plaque underline underline-offset-4">
                All trails
              </Link>
            </div>
            <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
              {home.trails.map((trail, index) => (
                <TrailCard key={trail.slug} trail={trail} isWide={index === 0} />
              ))}
              <PersonalTrail artists={home.artists} />
            </div>
          </div>
        </section>
      )}

      {0 < home.spots.length && (
        <section className="page pt-20 md:pt-24">
          <h2 className="title text-[34px] leading-tight md:text-[44px]">Plaques, studios and stages</h2>
          <div className="shelf mt-6 auto-cols-[78%] md:auto-cols-[42%] xl:mx-0 xl:grid-flow-row xl:grid-cols-4 xl:gap-x-6 xl:gap-y-11 xl:overflow-visible xl:px-0">
            {home.spots.map((pin) => (
              <PinCard key={pin.id} pin={pin} sizes="(width >= 80rem) 300px, (width >= 48rem) 42vw, 78vw" />
            ))}
          </div>
          <Link href="/explore" className="btn btn-solid mt-12">
            See all {countPlaces(home.total)} on the map
          </Link>
        </section>
      )}
    </>
  );
}

function PersonalTrail({ artists }: { artists: string[] }) {
  const topArtists = spotifyStore.use((state) => state.topArtists);
  const onMap = topArtists.map((artist) => artist.name).filter((name) => artists.includes(name));
  return (
    <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] bg-plaque p-7 text-white md:flex-row md:items-center md:p-10 lg:col-span-2">
      <div>
        <h3 className="title text-[28px] leading-[34px]">A trail around your own music</h3>
        <p className="mt-2 max-w-[52ch] leading-6">
          {0 < onMap.length
            ? `You listen to ${onMap.slice(0, 3).join(', ')}. We can plan the stops around them.`
            : 'Use your Spotify playlists, or pick your favorite artists here. Say how long you have, and get a route.'}
        </p>
      </div>
      <div className="flex flex-none flex-wrap gap-3">
        <SpotifyButton className="bg-white text-plaque hover:bg-mist" />
        <PickArtistsLink className="border-[1.5px] border-white hover:bg-plaque-dark" />
      </div>
    </div>
  );
}

function cityHref(city: string) {
  return `/explore?city=${encodeURIComponent(city)}`;
}

export function countPlaces(count: number) {
  return `${count.toLocaleString('en')} ${count === 1 ? 'place' : 'places'}`;
}
