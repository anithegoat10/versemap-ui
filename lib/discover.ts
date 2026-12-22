// Turns the flat list of pins into cities, trails and shelves. Pure, so the server
// and the browser build the same page from the same pins.
import {
  calculateTotalRouteDistanceKm,
  getHaversineDistanceKm,
  optimizeStopsNearestNeighbor,
} from './routing';
import { ERA_PRESETS } from './types';
import type { NormalizedPin, PinCategory } from './types';
import { readYears } from './years';

export interface MusicCity {
  name: string;
  country: string | null;
  count: number;
  lat: number;
  lng: number;
  cover: NormalizedPin;
}

export interface Trail {
  slug: string;
  title: string;
  /** Null for a city trail. */
  years: string | null;
  description: string;
  stops: NormalizedPin[];
  distanceKm: number;
  /** A line on the way to each stop, by pin id. Curated trails only. */
  transitions?: Record<string, string>;
}

export interface ExploreFilters {
  city: string;
  artist: string;
  category: string;
  /** A scene of the Era Time-Machine. */
  era: string;
  /** Such as "1960s". */
  decade: string;
  /** Such as "1964-1972", when no decade is picked. */
  years: string;
  query: string;
}

const ERA_TRAIL_RADIUS_KM = 60;
export const MIN_TRAIL_STOPS = 3;
const MAX_TRAIL_STOPS = 12;
const NEARBY_KM = 60;

/** Pins with a real photo first, otherwise in the order given. */
export function photosFirst(pins: NormalizedPin[]): NormalizedPin[] {
  return [...pins.filter((pin) => pin.photoUrl), ...pins.filter((pin) => !pin.photoUrl)];
}

const MAX_EXACT_STOPS = 14;

/**
 * The order with the least walking, in straight lines, that visits every stop once.
 * With `from`, the walk to the first stop counts too, so the trail sets off from there.
 */
export function orderStops(stops: NormalizedPin[], from?: { lat: number; lng: number }): NormalizedPin[] {
  if (stops.length < 2) return stops;
  return stops.length <= MAX_EXACT_STOPS ? orderExactly(stops, from) : orderByNearest(stops, from);
}

/** Held-Karp: builds the shortest path to each stop through every possible set of earlier stops. */
function orderExactly(stops: NormalizedPin[], from?: { lat: number; lng: number }): NormalizedPin[] {
  const n = stops.length;
  const km = stops.map((a) => stops.map((b) => getHaversineDistanceKm(a.lat, a.lng, b.lat, b.lng)));
  const shortest = new Float64Array((1 << n) * n).fill(Infinity);
  const previous = new Int8Array((1 << n) * n).fill(-1);
  stops.forEach((stop, i) => {
    shortest[(1 << i) * n + i] = from ? getHaversineDistanceKm(from.lat, from.lng, stop.lat, stop.lng) : 0;
  });
  for (let visited = 1; visited < 1 << n; visited++) {
    for (let last = 0; last < n; last++) {
      const soFar = shortest[visited * n + last];
      if (soFar === Infinity) continue;
      for (let next = 0; next < n; next++) {
        if (visited & (1 << next)) continue;
        const cell = (visited | (1 << next)) * n + next;
        if (soFar + km[last][next] < shortest[cell]) {
          shortest[cell] = soFar + km[last][next];
          previous[cell] = last;
        }
      }
    }
  }

  let visited = (1 << n) - 1;
  let last = 0;
  for (let i = 1; i < n; i++) if (shortest[visited * n + i] < shortest[visited * n + last]) last = i;
  const route: NormalizedPin[] = [];
  while (last !== -1) {
    route.unshift(stops[last]);
    const before = previous[visited * n + last];
    visited ^= 1 << last;
    last = before;
  }
  // Both directions are equally long, so keep the one that starts nearer the top of the list given.
  return !from && stops.indexOf(route[n - 1]) < stops.indexOf(route[0]) ? route.reverse() : route;
}

/** Tries every stop as the start and keeps the shortest nearest-next walk. */
function orderByNearest(stops: NormalizedPin[], from?: { lat: number; lng: number }): NormalizedPin[] {
  // shortcut: close to shortest, not always shortest, and n³; only trips saved by hand get past 14 stops
  let best = stops;
  let bestKm = Infinity;
  stops.forEach((start) => {
    const route = optimizeStopsNearestNeighbor([start, ...stops.filter((stop) => stop !== start)]);
    const approach = from ? getHaversineDistanceKm(from.lat, from.lng, start.lat, start.lng) : 0;
    const km = approach + calculateTotalRouteDistanceKm(route);
    if (km < bestKm) [best, bestKm] = [route, km];
  });
  return best;
}

export function listCities(pins: NormalizedPin[]): MusicCity[] {
  const groups = new Map<string, NormalizedPin[]>();
  for (const pin of pins) {
    if (pin.city) groups.set(pin.city, [...(groups.get(pin.city) ?? []), pin]);
  }
  return [...groups]
    .map(([name, group]) => ({
      name,
      country: group[0].country,
      count: group.length,
      lat: group.reduce((sum, pin) => sum + pin.lat, 0) / group.length,
      lng: group.reduce((sum, pin) => sum + pin.lng, 0) / group.length,
      cover: photosFirst(group)[0],
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function buildTrail(trail: Omit<Trail, 'stops' | 'distanceKm'>, pins: NormalizedPin[]): Trail | null {
  const picked = photosFirst(pins).slice(0, MAX_TRAIL_STOPS);
  if (picked.length < MIN_TRAIL_STOPS) return null;
  const stops = orderStops(picked);
  return { ...trail, stops, distanceKm: calculateTotalRouteDistanceKm(stops) };
}

/** Era trails first, then a trail for each city that an era trail does not already cover. Stops at `limit`. */
export function listTrails(pins: NormalizedPin[], limit = Infinity): Trail[] {
  const eraTrails = ERA_PRESETS.map((era) =>
    buildTrail(
      { slug: era.slug, title: era.label, years: era.years, description: era.description },
      pins.filter(
        (pin) =>
          matchesEraTag(pin, era.id) &&
          getHaversineDistanceKm(pin.lat, pin.lng, era.center.lat, era.center.lng) <= ERA_TRAIL_RADIUS_KM
      )
    )
  ).filter((trail) => trail !== null);

  const covered = new Set(eraTrails.flatMap((trail) => trail.stops.map((stop) => stop.id)));
  const trails = eraTrails.slice(0, limit);
  for (const city of listCities(pins)) {
    if (limit <= trails.length) break;
    const spots = pins.filter((pin) => pin.city === city.name);
    if (spots.filter((pin) => covered.has(pin.id)).length > spots.length / 2) continue;
    const artists = [...new Set(spots.map((pin) => pin.artist))];
    const trail = buildTrail(
      {
        slug: toSlug(city.name),
        title: city.name,
        years: null,
        description:
          artists.length === 1
            ? `The places behind ${artists[0]} songs, in one city.`
            : `Places from songs by ${artists.slice(0, 3).join(', ')}${artists.length > 3 ? ' and more' : ''}.`,
      },
      spots
    );
    if (trail) trails.push(trail);
  }
  return trails;
}

/** What a row without an artist is filed under. It has no page. */
export const UNKNOWN_ARTIST = 'Unknown artist';

/** The city guide, or the map for a name with no Latin letters, which has no slug and so no page. */
export function cityHref(city: string): string {
  const slug = toSlug(city);
  return slug ? `/city/${slug}` : `/explore?city=${encodeURIComponent(city)}`;
}

export function artistHref(artist: string): string {
  const slug = artist === UNKNOWN_ARTIST ? '' : toSlug(artist);
  return slug ? `/artist/${slug}` : `/explore?artist=${encodeURIComponent(artist)}`;
}

export function toSlug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function matchesEraTag(pin: NormalizedPin, eraId: string): boolean {
  const word = { GREENWICH_VILLAGE: 'greenwich', LAUREL_CANYON: 'laurel', SWINGING_LONDON: 'london' }[eraId];
  return Boolean(word) && pin.sceneTags.some((tag) => tag.toLowerCase().includes(word as string));
}

/** The Era Time-Machine: by tag, by region, or by the artist who defined the scene. */
function matchesEra(pin: NormalizedPin, eraId: string): boolean {
  const { lat, lng } = pin;
  const artist = pin.artist.toLowerCase();
  if (matchesEraTag(pin, eraId)) return true;
  if (eraId === 'GREENWICH_VILLAGE') {
    return (40.5 < lat && lat < 42.2 && -74.5 < lng && lng < -73.7) || artist.includes('dylan');
  }
  if (eraId === 'LAUREL_CANYON') {
    return (33.5 < lat && lat < 35.5 && -119 < lng && lng < -110) || artist.includes('eagles');
  }
  if (eraId === 'SWINGING_LONDON') return 51 < lat && lat < 53.6 && -4.5 < lng && lng < 0.5;
  return false;
}

export function getSearchWords(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/** `inStories` has, for each searched word, the ids of the pins whose story contains it. */
export function filterPins(
  pins: NormalizedPin[],
  filters: ExploreFilters,
  inStories: Record<string, string[]> = {}
): NormalizedPin[] {
  const same = (a: string | null, b: string) => a?.toLowerCase() === b.trim().toLowerCase();
  const isKnownCity = pins.some((pin) => same(pin.city, filters.city));
  // A destination that is not one of our cities still searches countries, streets and areas.
  const words = getSearchWords(`${filters.query} ${isKnownCity ? '' : filters.city}`);
  const storyHits = new Map(words.map((word) => [word, new Set(inStories[word])]));
  const era = ERA_PRESETS.find((preset) => preset.id === filters.era || preset.slug === filters.era);

  const years = readYears(filters);

  return pins.filter((pin) => {
    if (isKnownCity && !same(pin.city, filters.city)) return false;
    if (filters.artist && !same(pin.artist, filters.artist)) return false;
    if (filters.category && pin.category !== filters.category) return false;
    if (era && !matchesEra(pin, era.id)) return false;
    if (years && !(pin.releaseYear && years[0] <= pin.releaseYear && pin.releaseYear <= years[1])) return false;
    if (words.length === 0) return true;
    const text = [
      pin.title, pin.artist, pin.songOrAlbum, pin.releaseYear, pin.rawQuery,
      pin.city, pin.country, pin.neighborhood, pin.streetAddress, ...pin.sceneTags,
    ].join(' ').toLowerCase();
    return words.every((word) => text.includes(word) || storyHits.get(word)?.has(pin.id));
  });
}

export interface NearbyPin {
  pin: NormalizedPin;
  distanceKm: number;
}

export function listNearby(pins: NormalizedPin[], from: NormalizedPin, limit = 4): NearbyPin[] {
  return pins
    .filter((pin) => pin.id !== from.id)
    .map((pin) => ({ pin, distanceKm: getHaversineDistanceKm(from.lat, from.lng, pin.lat, pin.lng) }))
    .filter(({ distanceKm }) => distanceKm <= NEARBY_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

/** Up to five landmarks with a photo and a story, from different artists where possible. */
export function pickFeatured(pins: NormalizedPin[], storyIds: string[]): NormalizedPin[] {
  const withStory = new Set(storyIds);
  const candidates = photosFirst(pins.filter((pin) => withStory.has(pin.id)));
  const seen = new Set<string>();
  const varied = candidates.filter((pin) => !seen.has(pin.artist) && seen.add(pin.artist));
  return photosFirst([...varied, ...candidates.filter((pin) => !varied.includes(pin))]).slice(0, 5);
}

const HOME_TRAILS = 3;
const SPOT_CATEGORIES: PinCategory[] = ['PLAQUE_TRIBUTE', 'RECORDING_STUDIO', 'HISTORIC_VENUE', 'TRIBUTE_MURAL'];

export interface HomeData {
  total: number;
  featured: NormalizedPin[];
  cities: MusicCity[];
  trails: Trail[];
  spots: NormalizedPin[];
  artists: string[];
}

export function buildHome(pins: NormalizedPin[], featured: NormalizedPin[]): HomeData {
  const featuredIds = new Set(featured.map((pin) => pin.id));
  const spots = pins.filter((pin) => SPOT_CATEGORIES.includes(pin.category) && !featuredIds.has(pin.id));
  return {
    total: pins.length,
    featured,
    cities: listCities(pins),
    trails: listTrails(pins, HOME_TRAILS),
    spots: photosFirst(spots).slice(0, 8),
    artists: [...new Set(pins.map((pin) => pin.artist))].sort(),
  };
}
