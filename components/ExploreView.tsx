'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { filterPins, getSearchWords, listCities, photosFirst } from '../lib/discover';
import type { ExploreFilters } from '../lib/discover';
import { CATEGORY_LABELS, describeSong } from '../lib/pinData';
import { loadPins, pinStore } from '../lib/pinStore';
import { fetchStoryIds } from '../lib/pins';
import { ERA_PRESETS } from '../lib/types';
import type { NormalizedPin, PinCategory } from '../lib/types';
import { useMediaQuery } from '../lib/useMediaQuery';
import { groupByVenue } from '../lib/venues';
import { DECADES, getTimeline, readYears, writeYears } from '../lib/years';
import type { YearRange } from '../lib/years';
import EraBar from './EraBar';
import { countPlaces } from './HomeView';
import { CloseIcon, ListIcon, MapIcon, SearchIcon } from './icons';
import LazyMap from './LazyMap';
import PinCard, { StatusLine } from './PinCard';
import PinPicture from './PinPicture';
import PlayButton from './PlayButton';
import SaveButton from './SaveButton';

const PAGE_SIZE = 24;
const PARAMS: Record<keyof ExploreFilters, string> = {
  city: 'city',
  artist: 'artist',
  category: 'category',
  era: 'era',
  decade: 'decade',
  years: 'years',
  query: 'q',
};

/** Browsers limit how often the address may change, so a moving slider writes it once it rests. */
const YEARS_REST_MS = 250;

export default function ExploreView() {
  const params = useSearchParams();
  const { pins, status, error } = pinStore.use((state) => state);
  const isSplit = useMediaQuery('(width >= 64rem)');
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shownCount, setShownCount] = useState(PAGE_SIZE);

  const search = params.toString();
  const yearsTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Years picked on the slider but not yet in the address. Any change of the address ends it. */
  const [draft, setDraft] = useState<{ search: string; decade: string; years: string } | null>(null);
  const filters = useMemo<ExploreFilters>(() => {
    const read = new URLSearchParams(search);
    return {
      city: read.get(PARAMS.city)?.trim() ?? '',
      artist: read.get(PARAMS.artist)?.trim() ?? '',
      category: read.get(PARAMS.category)?.trim() ?? '',
      era: read.get(PARAMS.era)?.trim() ?? '',
      decade: read.get(PARAMS.decade)?.trim() ?? '',
      years: read.get(PARAMS.years)?.trim() ?? '',
      query: read.get(PARAMS.query)?.trim() ?? '',
      ...(draft?.search === search ? { decade: draft.decade, years: draft.years } : {}),
    };
  }, [search, draft]);

  const { inStories, storyError } = useStorySearch(`${filters.query} ${filters.city}`);
  const results = useMemo(() => photosFirst(filterPins(pins, filters, inStories)), [pins, filters, inStories]);
  const selected = useMemo(
    () => groupByVenue(results).find((venue) => venue.some((pin) => pin.id === selectedId)),
    [results, selectedId]
  );
  const showsMap = isSplit || isMapOpen;
  const timeline = useMemo(() => getTimeline(pins), [pins]);
  const undated = useMemo(
    () =>
      filters.decade || filters.years
        ? filterPins(pins, { ...filters, decade: '', years: '' }, inStories).filter((pin) => !pin.releaseYear).length
        : 0,
    [pins, filters, inStories]
  );

  // Leaving the page within that moment must not rewrite the next page's address.
  useEffect(() => () => clearTimeout(yearsTimer.current), []);

  // Escape closes the picked place first, then the phone's map.
  useEffect(() => {
    if (!selectedId && !isMapOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (selectedId) setSelectedId(null);
      else setIsMapOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selectedId, isMapOpen]);

  /** Filters live in the address, so a view can be shared and Back works. */
  function setFilter(changes: Partial<ExploreFilters>) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      const name = PARAMS[key as keyof ExploreFilters];
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setShownCount(PAGE_SIZE);
    setSelectedId(null);
    window.history.replaceState(null, '', next.size === 0 ? '/explore' : `/explore?${next}`);
  }

  function setYears(range: YearRange | null) {
    const next = range ? writeYears(range, timeline) : { decade: '', years: '' };
    setDraft({ search, ...next });
    clearTimeout(yearsTimer.current);
    yearsTimer.current = setTimeout(() => setFilter(next), YEARS_REST_MS);
  }

  const eraBar = status === 'ready' && (
    <EraBar
      value={readYears(filters)}
      timeline={timeline}
      onChange={setYears}
      note={0 < undated && !(showsMap && !isSplit) ? `${countPlaces(undated)} without a year ${undated === 1 ? 'is' : 'are'} left out.` : null}
    />
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]">
      <div className={`page min-w-0 pt-6 pb-24 lg:pr-8 lg:pb-16 xl:pr-10 ${showsMap && !isSplit ? 'hidden' : ''}`}>
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="title text-[34px] leading-tight md:text-[40px]">
            {status === 'ready' ? describeResults(results.length, filters) : 'Explore the map'}
          </h1>
          {Object.values(filters).some(Boolean) && (
            <Link href="/explore" className="flex min-h-11 items-center font-semibold whitespace-nowrap text-plaque underline underline-offset-4">
              Clear all
            </Link>
          )}
        </div>
        <Filters pins={pins} filters={filters} onChange={setFilter}>
          {!(showsMap && !isSplit) && eraBar}
        </Filters>

        {storyError && (
          <p role="alert" className="mt-4 text-[15px] leading-6 text-alert">
            {storyError} Titles, artists and streets are still searched.
          </p>
        )}

        {status === 'loading' && <CardSkeletons />}

        {status === 'error' && (
          <div role="alert" className="mt-8 rounded-[20px] bg-mist p-7">
            <p className="text-lg">{error}</p>
            <button type="button" onClick={loadPins} className="btn btn-solid mt-5">
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && results.length === 0 && (
          <div className="mt-8 rounded-[20px] bg-mist p-7">
            <p className="text-lg">Nothing on the map matches all of that yet.</p>
            <p className="mt-1 text-muted">Remove a filter, or look at every landmark.</p>
            <Link href="/explore" className="btn btn-solid mt-5">
              Show every landmark
            </Link>
          </div>
        )}

        {0 < results.length && (
          <>
            <div className="mt-7 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 min-[110rem]:grid-cols-3">
              {results.slice(0, shownCount).map((pin, index) => (
                <PinCard
                  key={pin.id}
                  pin={pin}
                  sizes="(width >= 64rem) 27vw, (width >= 40rem) 46vw, 92vw"
                  isPriority={index < 2}
                  isActive={pin.id === (hoveredId ?? selectedId)}
                  onHover={setHoveredId}
                />
              ))}
            </div>
            {shownCount < results.length && (
              <button
                type="button"
                onClick={() => setShownCount(shownCount + PAGE_SIZE)}
                className="btn btn-line mt-12"
              >
                Show {Math.min(PAGE_SIZE, results.length - shownCount)} more
              </button>
            )}
          </>
        )}
      </div>

      {showsMap && (
        <div className="sticky top-(--header) flex h-[calc(100dvh-var(--header))] flex-col">
          {!isSplit && <div className="page flex-none overflow-hidden pt-2 pb-1">{eraBar}</div>}
          <div className="relative min-h-0 flex-1 overflow-hidden bg-mist">
            {status === 'ready' && (
              <LazyMap
                label={`Map of ${countPlaces(results.length)}`}
                pins={results}
                activeId={hoveredId ?? selectedId}
                onHover={setHoveredId}
                onSelect={setSelectedId}
              />
            )}
            {selected && (
              <SelectedCard key={selected[0].id} pins={selected} onClose={() => setSelectedId(null)} />
            )}
            {!isSplit && status === 'ready' && results.length === 0 && (
              <p role="status" className="absolute inset-x-4 top-4 z-10 mx-auto max-w-[460px] rounded-[20px] bg-white p-4 text-center shadow-float">
                Nothing on the map matches. Pick other years, or show the list to change the filters.
              </p>
            )}
          </div>
        </div>
      )}

      {!isSplit && (isMapOpen || 0 < results.length) && (
        <button
          type="button"
          onClick={() => {
            setIsMapOpen(!isMapOpen);
            window.scrollTo({ top: 0 });
          }}
          className={`btn btn-solid fixed z-20 whitespace-nowrap shadow-float ${selected && isMapOpen ? 'top-[calc(var(--header)+7.75rem)] left-3' : 'bottom-[calc(1.5rem+var(--player))] left-1/2 -translate-x-1/2'}`}
        >
          {isMapOpen ? <ListIcon /> : <MapIcon />}
          {isMapOpen ? 'Show list' : 'Show map'}
        </button>
      )}
    </div>
  );
}

/** The page does not hold the stories, so the database looks through them, one word at a time. */
function useStorySearch(query: string) {
  const [inStories, setInStories] = useState<Record<string, string[]>>({});
  const [storyError, setStoryError] = useState<string | null>(null);
  const words = getSearchWords(query).join(' ');

  useEffect(() => {
    let isCurrent = true;
    const missing = words.split(' ').filter((word) => word && !storyHits.has(word));
    Promise.all(missing.map(async (word) => storyHits.set(word, await fetchStoryIds(word)))).then(
      () => {
        if (!isCurrent) return;
        setInStories(Object.fromEntries(words.split(' ').map((word) => [word, storyHits.get(word) ?? []])));
        setStoryError(null);
      },
      (error: unknown) => {
        if (isCurrent) setStoryError(error instanceof Error ? error.message : 'The stories could not be searched.');
      }
    );
    return () => {
      isCurrent = false;
    };
  }, [words]);

  return { inStories, storyError };
}

/** Words already looked up during this visit. */
const storyHits = new Map<string, string[]>();

function describeResults(count: number, filters: ExploreFilters): string {
  const { city, artist } = filters;
  const years = readYears(filters);
  const decade = DECADES.find(({ range }) => range === years);
  const when = decade ? `, ${decade.label}` : years ? `, ${years[0] === years[1] ? years[0] : `${years[0]} to ${years[1]}`}` : '';
  const where = `${city ? ` in ${city}` : ''}${when}`;
  return artist ? `${countPlaces(count)} for ${artist}${where}` : `${countPlaces(count)}${where}`;
}

interface FiltersProps {
  pins: NormalizedPin[];
  filters: ExploreFilters;
  onChange: (changes: Partial<ExploreFilters>) => void;
  /** The timeline, below the kinds of place. */
  children?: React.ReactNode;
}

function Filters({ pins, filters, onChange, children }: FiltersProps) {
  const input = useRef<HTMLInputElement>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cities = useMemo(() => listCities(pins).map((city) => city.name), [pins]);
  const artists = useMemo(() => [...new Set(pins.map((pin) => pin.artist))].sort(), [pins]);
  const categories = (Object.keys(CATEGORY_LABELS) as PinCategory[]).filter((category) =>
    pins.some((pin) => pin.category === category)
  );

  // Keeps the box in step with Back, Forward and links, but never while you are typing in it.
  useEffect(() => {
    if (input.current && document.activeElement !== input.current) input.current.value = filters.query;
  }, [filters.query]);

  function search(value: string, delayMs: number) {
    clearTimeout(typing.current);
    typing.current = setTimeout(() => onChange({ query: value.trim() }), delayMs);
  }

  return (
    <search className="mt-4 flex flex-col gap-3">
      <form
        className="flex h-13 items-center gap-3 rounded-full border border-line pl-5 focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-plaque focus-within:outline-solid"
        onSubmit={(event) => {
          event.preventDefault();
          search(input.current?.value ?? '', 0);
          input.current?.blur();
        }}
      >
        <SearchIcon size={18} />
        <input
          ref={input}
          type="search"
          enterKeyHint="search"
          aria-keyshortcuts="/"
          aria-label="Search by song, artist or street"
          placeholder="Song, artist or street"
          defaultValue={filters.query}
          onChange={(event) => search(event.target.value, 250)}
          className="h-full min-w-0 flex-1 rounded-full bg-transparent pr-5 placeholder:text-muted focus:outline-none"
        />
      </form>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Select label="City" value={filters.city} options={cities} onChange={(city) => onChange({ city })} all="All cities" />
        <Select label="Artist" value={filters.artist} options={artists} onChange={(artist) => onChange({ artist })} all="All artists" />
        <Select
          label="Scene"
          value={ERA_PRESETS.find((era) => era.slug === filters.era || era.id === filters.era)?.slug ?? ''}
          options={ERA_PRESETS.map((era) => [era.slug, `${era.label}, ${era.years}`] as const)}
          onChange={(era) => onChange({ era })}
          all="All scenes"
          className="col-span-2 sm:col-span-1"
        />
      </div>
      <div role="group" aria-label="Kind of place" className="shelf auto-cols-max gap-2.5 lg:mx-0 lg:flex lg:flex-wrap lg:px-0">
        {categories.map((category) => {
          const isOn = filters.category === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isOn}
              onClick={() => onChange({ category: isOn ? '' : category })}
              className={`min-h-11 rounded-full px-4.5 whitespace-nowrap ${isOn ? 'bg-plaque font-semibold text-white' : 'border border-line font-medium hover:bg-mist'}`}
            >
              {CATEGORY_LABELS[category]}
            </button>
          );
        })}
      </div>
      {children}
    </search>
  );
}

interface SelectProps {
  label: string;
  value: string;
  all: string;
  options: (string | readonly [value: string, label: string])[];
  onChange: (value: string) => void;
  className?: string;
}

function Select({ label, value, all, options, onChange, className = '' }: SelectProps) {
  const pairs = options.map((option) => (typeof option === 'string' ? ([option, option] as const) : option));
  // An address can ask for "london". Show it as the city it matches, or as typed.
  const match = pairs.find(([option]) => option.toLowerCase() === value.toLowerCase());
  return (
    <select
      aria-label={label}
      value={match?.[0] ?? value}
      onChange={(event) => onChange(event.target.value)}
      className={`select h-12 w-full min-w-0 truncate rounded-full ${value ? 'border-plaque font-semibold text-plaque' : 'border-line'} ${className}`}
    >
      <option value="">{all}</option>
      {value && !match && <option value={value}>{value}</option>}
      {pairs.map(([option, text]) => (
        <option key={option} value={option}>
          {text}
        </option>
      ))}
    </select>
  );
}

/** The picked address: one landmark, or a list of every story there. */
function SelectedCard({ pins, onClose }: { pins: NormalizedPin[]; onClose: () => void }) {
  const [pin] = pins;
  const isStack = 1 < pins.length;
  const place = pins.find((other) => other.streetAddress) ?? pin;
  return (
    <article
      aria-label={isStack ? `${pins.length} stories here` : undefined}
      className={`stop-card absolute inset-x-4 bottom-[calc(1rem+var(--player))] z-10 mx-auto max-w-[460px] rounded-[24px] bg-white p-3 shadow-float ${isStack ? 'flex max-h-[calc(100%-2rem-var(--player))] flex-col' : 'flex gap-4'}`}
    >
      {isStack ? (
        <>
          <div className="px-2 pt-1.5 pr-12 pb-2">
            <h2 className="title text-[22px] leading-7">{pins.length} stories here</h2>
            <p className="text-[15px] leading-5 text-muted">
              {[place.streetAddress, place.city].filter(Boolean).join(', ')}
            </p>
          </div>
          <ul className="min-h-0 overflow-y-auto overscroll-contain">
            {pins.map((story) => (
              <li key={story.id} className="relative flex items-center gap-3 border-t border-line py-2.5 pr-1 pl-2">
                <PinPicture pin={story} sizes="56px" className="size-14 flex-none rounded-xl" />
                <div className="min-w-0 flex-1">
                  <h3 className="title line-clamp-3 text-[18px] leading-[1.2]">
                    <Link href={`/place/${story.id}`} className="hover:text-plaque after:absolute after:inset-0">
                      {story.name}
                    </Link>
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-[15px] leading-5 text-muted">{describeSong(story)}</p>
                </div>
                <PlayButton pin={story} />
                <SaveButton pin={story} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <PinPicture pin={pin} sizes="128px" className="h-auto w-28 flex-none rounded-2xl sm:w-32" />
          <div className="flex min-w-0 flex-1 flex-col py-1">
            <h2 className="title line-clamp-2 pr-10 text-[20px] leading-6">
              <Link href={`/place/${pin.id}`} className="hover:text-plaque after:absolute after:inset-0">
                {pin.name}
              </Link>
            </h2>
            <p className="mt-1 line-clamp-1 text-[15px] leading-5 text-muted">{describeSong(pin)}</p>
            <StatusLine pin={pin} />
            <div className="mt-auto flex gap-2 pt-2">
              <PlayButton pin={pin} />
              <SaveButton pin={pin} />
            </div>
          </div>
        </>
      )}
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute top-1.5 right-1.5 z-10 grid size-11 place-items-center rounded-full text-muted hover:bg-mist"
      >
        <CloseIcon />
      </button>
    </article>
  );
}

export function CardSkeletons() {
  return (
    <div aria-busy="true" className="mt-7 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2">
      <p role="status" className="sr-only">
        Loading landmarks
      </p>
      {[0, 1, 2, 3].map((key) => (
        <div key={key} aria-hidden="true" className="animate-pulse">
          <div className="aspect-[4/3] rounded-[20px] bg-mist" />
          <div className="mt-4 h-6 w-3/4 rounded-md bg-mist" />
          <div className="mt-2.5 h-4 w-1/2 rounded-md bg-mist" />
        </div>
      ))}
    </div>
  );
}
