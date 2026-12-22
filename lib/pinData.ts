import { artistsLooselyMatch, getHaversineDistanceKm } from './routing';
import type { NormalizedPin, PhotoCredit, PinCategory, PinDetails, PinRow } from './types';

interface ItunesSearchResponse {
  results?: { artistName?: string; previewUrl?: string; artworkUrl100?: string }[];
}

export interface PinMedia {
  cover: string | null;
  audio: string | null;
}

const SAME_PLACE_KM = 0.25;
const SAME_SPOT_KM = 0.03;
/** Of latitude: about 1.1 km, well past both distances above. */
const NEIGHBOUR_DEGREES = 0.01;

export const CATEGORY_LABELS: Record<PinCategory, string> = {
  RECORDING_STUDIO: 'Studios',
  HISTORIC_VENUE: 'Venues and studios',
  ALBUM_COVER: 'Album covers',
  LYRIC_MENTION: 'In the lyrics',
  TRIBUTE_MURAL: 'Murals and tributes',
  PLAQUE_TRIBUTE: 'Plaques',
};

/** Looks up artwork and a 30s preview. `status` is 0 when Apple could not be reached. */
export async function findPinMedia(
  pin: Pick<NormalizedPin, 'artist' | 'songOrAlbum' | 'title'>
): Promise<PinMedia & { status: number }> {
  try {
    const query = encodeURIComponent(`${pin.artist} ${pin.songOrAlbum || pin.title}`);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${query}&media=music&entity=song&limit=10`
    );
    if (!res.ok) return { cover: null, audio: null, status: res.status };
    const json: ItunesSearchResponse = await res.json();
    // Apple also returns covers and lookalikes. Someone else's song is worse than none.
    const match = json.results?.find(
      (result) => result.previewUrl && artistsLooselyMatch(pin.artist, result.artistName ?? '')
    );
    return {
      cover: match?.artworkUrl100 ? toLargeCover(match.artworkUrl100) : null,
      audio: match?.previewUrl ?? null,
      status: res.status,
    };
  } catch {
    return { cover: null, audio: null, status: 0 };
  }
}

/** Same artist and title within 250 m, measured on both latitude and longitude. */
export function isSamePin(
  a: Pick<NormalizedPin, 'title' | 'artist' | 'lat' | 'lng'>,
  b: Pick<NormalizedPin, 'title' | 'artist' | 'lat' | 'lng'>
): boolean {
  return (
    a.title.trim().toLowerCase() === b.title.trim().toLowerCase() &&
    a.artist.trim().toLowerCase() === b.artist.trim().toLowerCase() &&
    getHaversineDistanceKm(a.lat, a.lng, b.lat, b.lng) < SAME_PLACE_KM
  );
}

/** The words that tell one place from another, without the ones that only describe a kind of record. */
function getNameWords(pin: NormalizedPin): string[] {
  const words = pin.title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.filter((word) => !['the', 'a', 'album', 'cover', 'site', 'location'].includes(word));
}

/**
 * One place stored again under a longer or shorter name. Neighbours are often different
 * landmarks, so distance alone never counts: the song, the kind and the name must match too.
 */
function isRenamedPin(a: NormalizedPin, b: NormalizedPin): boolean {
  if (a.artist !== b.artist || a.category !== b.category) return false;
  if (!a.songOrAlbum || a.songOrAlbum !== b.songOrAlbum) return false;
  if (SAME_SPOT_KM <= getHaversineDistanceKm(a.lat, a.lng, b.lat, b.lng)) return false;
  const [short, long] = [getNameWords(a), getNameWords(b)].sort((x, y) => x.length - y.length);
  return 0 < short.length && short.every((word) => long.includes(word));
}

/** Two early entries that are wrong, or repeat the Freewheelin' cover under a street name. */
function isKnownBadPin(pin: NormalizedPin): boolean {
  if (pin.artist === 'Led Zeppelin') return pin.title === 'Bourbon Street';
  return (
    pin.artist === 'Bob Dylan' &&
    pin.category === 'ALBUM_COVER' &&
    /jones st/i.test(pin.title) &&
    !/freewheelin/i.test(pin.title)
  );
}

/** Adds a row unless it has no location, is a known bad entry, or is already listed. */
export function addPinRow(pins: NormalizedPin[], row: PinRow): NormalizedPin[] {
  const pin = normalizeDatabaseRow(row);
  if (!pin.lat || !pin.lng) return pins;
  if (isKnownBadPin(pin)) return pins;
  // Comparing names is slow with thousands of pins, so only neighbours get that far.
  const isListed = pins.some(
    (other) =>
      other.id === pin.id ||
      (Math.abs(other.lat - pin.lat) < NEIGHBOUR_DEGREES && (isSamePin(other, pin) || isRenamedPin(other, pin)))
  );
  if (isListed) return pins;
  return [...pins, pin];
}

function normalizeCategory(rawCategory: string): PinCategory {
  const upper = rawCategory.toUpperCase();
  if (upper.includes('PLAQUE')) return 'PLAQUE_TRIBUTE';
  if (upper.includes('LYRIC')) return 'LYRIC_MENTION';
  if (upper.includes('COVER') || upper.includes('ALBUM')) return 'ALBUM_COVER';
  if (upper.includes('TRIBUTE') || upper.includes('MURAL')) return 'TRIBUTE_MURAL';
  if (upper.includes('STUDIO')) return 'RECORDING_STUDIO';
  return 'HISTORIC_VENUE';
}

const STATUS_WORDS: Record<string, string> = {
  INTACT_PUBLIC: 'Open to visit',
  OPERATIONAL: 'Open to visit',
  FACADE_PRIVATE: 'View from the street',
  LANDMARK_OR_PRIVATE: 'View from the street',
  LANDMARK_OR_PUBLIC: 'Public landmark',
  HISTORIC_SITE: 'Historic site',
  DEMOLISHED_PLAQUE: 'Gone, marked by a plaque',
};

/** site_status is about the building, so it wins over business_status. */
export function describeVisitorStatus(
  row: Partial<Pick<PinRow, 'visitor_status' | 'site_status' | 'business_status'>>
): string | null {
  for (const value of [row.visitor_status, row.site_status, row.business_status]) {
    const raw = value?.trim();
    if (!raw) continue;
    if (STATUS_WORDS[raw.toUpperCase()]) return STATUS_WORDS[raw.toUpperCase()];
    if (!/^[A-Z0-9_]+$/.test(raw)) return raw;
    const words = raw.replace(/_/g, ' ').toLowerCase();
    return words[0].toUpperCase() + words.slice(1);
  }
  return null;
}

// Fallback for rows saved before migration 002 added `city`. A stored city always wins.
const KNOWN_CITIES: [city: string, country: string, lat: number, lng: number, radiusKm: number][] = [
  ['London', 'United Kingdom', 51.5074, -0.1278, 25],
  ['Liverpool', 'United Kingdom', 53.4, -2.95, 12],
  ['Cambridge', 'United Kingdom', 52.2053, 0.1218, 8],
  ['Headley', 'United Kingdom', 51.114, -0.8212, 5],
  ['Machynlleth', 'United Kingdom', 52.6028, -3.8678, 8],
  ['Bushmills', 'United Kingdom', 55.2334, -6.5177, 8],
  ['New York', 'United States', 40.7306, -73.9866, 25],
  ['Los Angeles', 'United States', 34.0522, -118.3, 45],
  ['Minneapolis', 'United States', 44.9778, -93.265, 15],
  ['Dallas', 'United States', 32.7767, -96.797, 20],
  ['Nashville', 'United States', 36.1627, -86.7816, 20],
  ['Woodstock', 'United States', 42.0409, -74.1182, 8],
  ['Ashtabula', 'United States', 41.865, -80.7898, 8],
  ['Winslow', 'United States', 35.0242, -110.6974, 8],
  ['Delacroix', 'United States', 29.7616, -89.7909, 8],
];

function resolveCity(row: PinRow): { city: string | null; country: string | null } {
  const stored = row.city?.trim();
  if (stored) {
    return { city: stored.replace(/^(new york city|nyc)$/i, 'New York'), country: row.country?.trim() || null };
  }
  const known = KNOWN_CITIES.find(
    ([, , lat, lng, radiusKm]) =>
      getHaversineDistanceKm(Number(row.lat), Number(row.lng), lat, lng) <= radiusKm
  );
  return { city: known?.[0] ?? null, country: row.country?.trim() || (known?.[1] ?? null) };
}

function isWikimedia(url: string): boolean {
  return /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url);
}

/** Apple and Wikimedia both serve other sizes of the same picture from the same path. */
function toLargeCover(url: string): string {
  return url.replace(/\/\d+x\d+bb\./, '/600x600bb.');
}

/** The same Wikimedia photo at another width. Null when the host has only one size. */
export function resizePhoto(url: string, width: 500 | 960 | 1280): string | null {
  if (!isWikimedia(url)) return null;
  const [path] = url.split('?');
  if (path.includes('/thumb/')) return path.replace(/\/\d+px-/, `/${width}px-`);
  const [, base, folder, file] = path.match(/^(.+\/wikipedia\/\w+)\/(\w\/\w\w)\/([^/]+)$/) ?? [];
  return file ? `${base}/thumb/${folder}/${file}/${width}px-${file}` : null;
}

/** The credit link comes from the text itself, or from the Wikimedia file name. */
function readPhotoCredit(photoUrl: string, attribution: string | null | undefined): PhotoCredit | null {
  const raw = attribution?.trim();
  if (raw) {
    const url = raw.match(/https?:\/\/\S+/)?.[0] ?? null;
    const text = url ? raw.replace(url, '').replace(/[\s,;|(]+$/, '') : raw;
    return { text: text || 'Photo source', url };
  }
  if (!isWikimedia(photoUrl)) return null;
  const [, project, file] =
    photoUrl.match(/\/wikipedia\/(commons|en)\/(?:thumb\/)?\w\/\w\w\/([^/?]+)/) ?? [];
  if (!file) return { text: 'Wikimedia', url: null };
  const site = project === 'en' ? 'en.wikipedia.org' : 'commons.wikimedia.org';
  return {
    text: project === 'en' ? 'Wikipedia' : 'Wikimedia Commons',
    url: `https://${site}/wiki/File:${file}`,
  };
}

export function normalizeDatabaseRow(row: PinRow): PinDetails {
  const title = (row.title || 'Untitled location').trim();
  // Older rows keep a photo of the place in image_url. Logos are neither photo nor cover.
  const storedImage = row.image_url && !/logo|\.svg/i.test(row.image_url) ? row.image_url : null;
  const legacyPhoto = storedImage && isWikimedia(storedImage) ? storedImage : null;
  const photoUrl = row.place_image_url?.trim() || legacyPhoto;

  return {
    id: String(row.id),
    title,
    name: title.replace(/\s*\(["“][^)]*["”]\)$/, ''),
    artist: (row.artist || row.artist_name || 'Unknown artist').trim(),
    category: normalizeCategory(row.category || ''),
    lat: Number(row.lat),
    lng: Number(row.lng),
    placeId: row.google_place_id || '',
    story: row.lore?.trim() || row.lyric_quote?.trim() || row.quote_or_context?.trim() || null,
    songOrAlbum: row.song_title?.trim() || row.song_or_album?.trim() || '',
    releaseYear: row.release_year || null,
    sceneTags: row.scene_tags || [],
    rawQuery: row.search_query || '',
    ...resolveCity(row),
    neighborhood: row.neighborhood?.trim() || null,
    streetAddress: row.street_address?.trim() || null,
    photoUrl,
    photoCredit: photoUrl ? readPhotoCredit(photoUrl, row.place_image_attribution) : null,
    coverUrl: storedImage && !legacyPhoto ? toLargeCover(storedImage) : null,
    audioUrl: row.audio_preview_url || null,
    visitorStatus: describeVisitorStatus(row),
    visitorTip: row.visitor_tip?.trim() || null,
    lyricExcerpt: row.lyric_excerpt?.trim() || null,
    isApproximate: row.granularity?.toUpperCase() === 'WALKABLE_DISTRICT',
    verseTimestamp: row.exact_verse_timestamp?.trim() || null,
    previewSeekSeconds: row.preview_seek_seconds ?? 0,
  };
}

/** One line under a title: artist, song and year, without gaps for missing parts. */
export function describeSong(pin: Pick<NormalizedPin, 'artist' | 'songOrAlbum' | 'releaseYear'>): string {
  return [pin.artist, pin.songOrAlbum, pin.releaseYear].filter(Boolean).join(', ');
}

/** From the street to the country, without gaps for missing parts. */
export function getAddress(pin: NormalizedPin): string[] {
  return [pin.streetAddress, pin.neighborhood, pin.city, pin.country].filter((line) => line !== null);
}

/** The start of a text, cut after a whole word. */
export function excerpt(text: string, length: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= length ? flat : `${flat.slice(0, length).replace(/[\s,;:.]+\S*$/, '')}…`;
}
