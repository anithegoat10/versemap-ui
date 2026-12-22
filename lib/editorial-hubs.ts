// The data behind the city guides (/city/[slug]) and artist dossiers (/artist/[slug]).
import { cacheLife } from 'next/cache';
import { listAllTrails } from './curatedTrails';
import { UNKNOWN_ARTIST, listCities, photosFirst, toSlug } from './discover';
import type { MusicCity, Trail } from './discover';
import { resizePhoto } from './pinData';
import type { NormalizedPin } from './types';

export interface PinGroup {
  name: string;
  pins: NormalizedPin[];
}

export interface CityGuide {
  city: MusicCity;
  pins: NormalizedPin[];
  artists: PinGroup[];
  /** Such as "1961 to 1977". Null when no song here has a year. */
  years: string | null;
  /** Largest first. Leaves out landmarks without a neighborhood. */
  neighborhoods: PinGroup[];
  trails: Trail[];
  decades: PinGroup[];
}

export interface ArtistDossier {
  name: string;
  pins: NormalizedPin[];
  lead: NormalizedPin;
  years: string | null;
  cities: MusicCity[];
  decades: PinGroup[];
}

export function buildCityGuide(pins: NormalizedPin[], slug: string): CityGuide | null {
  const city = listCities(pins).find(({ name }) => toSlug(name) === slug);
  if (!city) return null;
  const inCity = pins.filter((pin) => pin.city === city.name);
  return {
    city,
    pins: inCity,
    artists: groupPins(inCity, (pin) => pin.artist).filter(({ name }) => name !== UNKNOWN_ARTIST),
    years: describeYears(inCity),
    neighborhoods: groupPins(inCity, (pin) => pin.neighborhood),
    trails: listAllTrails(pins).filter((trail) => trail.stops.some((stop) => stop.city === city.name)),
    decades: groupByDecade(inCity),
  };
}

export function buildArtistDossier(pins: NormalizedPin[], slug: string): ArtistDossier | null {
  const own = pins.filter((pin) => pin.artist !== UNKNOWN_ARTIST && toSlug(pin.artist) === slug);
  if (own.length === 0) return null;
  return {
    name: own[0].artist,
    pins: own,
    lead: photosFirst(own)[0],
    years: describeYears(own),
    cities: listCities(own),
    decades: groupByDecade(own),
  };
}

/** A name with no Latin letters or digits has no slug, so it has no page. */
export function listCitySlugs(pins: NormalizedPin[]): string[] {
  return listCities(pins).map(({ name }) => toSlug(name)).filter(Boolean);
}

export function listArtistSlugs(pins: NormalizedPin[]): string[] {
  const names = pins.map((pin) => pin.artist).filter((name) => name !== UNKNOWN_ARTIST);
  return [...new Set(names.map(toSlug))].filter(Boolean);
}

function groupPins(pins: NormalizedPin[], getName: (pin: NormalizedPin) => string | null): PinGroup[] {
  const groups = new Map<string, NormalizedPin[]>();
  for (const pin of pins) {
    const name = getName(pin);
    if (name) groups.set(name, [...(groups.get(name) ?? []), pin]);
  }
  return [...groups]
    .map(([name, group]) => ({ name, pins: group }))
    .sort((a, b) => b.pins.length - a.pins.length || a.name.localeCompare(b.name));
}

/** Oldest first, by the year of the song or album. Landmarks without a year come last. */
function groupByDecade(pins: NormalizedPin[]): PinGroup[] {
  const byYear = [...pins].sort(
    (a, b) => (a.releaseYear ?? Infinity) - (b.releaseYear ?? Infinity) || a.name.localeCompare(b.name)
  );
  const decades = new Map<string, NormalizedPin[]>();
  for (const pin of byYear) {
    const name = pin.releaseYear ? `${Math.floor(pin.releaseYear / 10)}0s` : 'Undated';
    decades.set(name, [...(decades.get(name) ?? []), pin]);
  }
  return [...decades].map(([name, group]) => ({ name, pins: group }));
}

function describeYears(pins: NormalizedPin[]): string | null {
  const years = pins.map((pin) => pin.releaseYear).filter((year) => year !== null);
  if (years.length === 0) return null;
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? String(first) : `${first} to ${last}`;
}

/** "A, B, C and more", or "A, B and C" when that is everyone. */
export function listNames(names: string[], limit = 3): string {
  const shown = limit < names.length ? [...names.slice(0, limit), 'more'] : names;
  return new Intl.ListFormat('en-GB').format(shown);
}

/** Google cuts the font down to these letters. Throws on failure, so that a failure is never cached. */
async function fetchFont(family: string, text: string): Promise<ArrayBuffer> {
  'use cache';
  cacheLife('max');
  const signal = AbortSignal.timeout(5000);
  const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`, { signal });
  const url = css.ok && /src: url\((.+?)\) format\('truetype'\)/.exec(await css.text())?.[1];
  if (!url) throw new Error(`Google Fonts has no ${family} (HTTP ${css.status})`);
  const font = await fetch(url, { signal });
  if (!font.ok) throw new Error(`${family} did not load (HTTP ${font.status})`);
  return font.arrayBuffer();
}

/** The site's two fonts for a share card. Undefined, which means the built-in font, if Google cannot be reached. */
export async function loadCardFonts(text: string) {
  try {
    const [newsreader, figtree] = await Promise.all([
      fetchFont('Newsreader:opsz,wght@72,500', text),
      fetchFont('Figtree:wght@500', text),
    ]);
    return [
      { name: 'Newsreader', data: newsreader },
      { name: 'Figtree', data: figtree },
    ];
  } catch (error) {
    console.error('Share card fonts:', error);
    return undefined;
  }
}

/** A picture as a data URL, because a share card fails as a whole when a picture in it does. */
export async function loadCardPicture(pin: NormalizedPin): Promise<string | null> {
  for (const url of [pin.photoUrl && (resizePhoto(pin.photoUrl, 960) ?? pin.photoUrl), pin.coverUrl]) {
    if (!url) continue;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const type = res.headers.get('content-type') ?? '';
      // The card renderer reads only these two.
      if (!res.ok || !/^image\/(jpeg|png)/.test(type)) throw new Error(`HTTP ${res.status}, ${type}`);
      return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
    } catch (error) {
      console.error(`Share card picture for ${pin.name}:`, error);
    }
  }
  return null;
}

/** HomeView has the same helper, but a server page cannot call a function from a client file. */
export function countPlaces(count: number): string {
  return `${count.toLocaleString('en')} ${count === 1 ? 'place' : 'places'}`;
}
