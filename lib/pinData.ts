import { getHaversineDistanceKm } from './routing';
import type { NormalizedPin, PinRow } from './types';

interface ItunesSearchResponse {
  results?: { previewUrl?: string; artworkUrl100?: string }[];
}

const SAME_PLACE_KM = 0.25;

async function fetchItunesFallback(
  artist: string,
  song: string
): Promise<{ img: string | null; audio: string | null }> {
  try {
    const query = encodeURIComponent(`${artist} ${song}`);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${query}&media=music&entity=song&limit=5`
    );
    if (res.ok) {
      const json: ItunesSearchResponse = await res.json();
      for (const result of json.results || []) {
        if (result.previewUrl) {
          const hiRes = result.artworkUrl100?.replace('100x100bb', '600x600bb') ?? null;
          return { img: hiRes, audio: result.previewUrl };
        }
      }
    } else {
      console.warn(`[iTunes] ${res.status} for "${artist} ${song}"`);
    }
  } catch (e) {
    console.warn(`[iTunes] lookup failed for "${artist} ${song}"`, e);
  }
  return { img: null, audio: null };
}

/** Fills missing artwork or audio from iTunes. Stored values always win. */
export async function hydratePinMedia(pin: NormalizedPin): Promise<NormalizedPin> {
  if (pin.image_url && pin.audio_preview_url) return pin;
  const itunes = await fetchItunesFallback(pin.artist, pin.songOrAlbum);
  return {
    ...pin,
    image_url: pin.image_url || itunes.img,
    audio_preview_url: pin.audio_preview_url || itunes.audio,
  };
}

/** Same artist and title within 250 m, measured on both latitude and longitude. */
export function isSamePin(a: NormalizedPin, b: NormalizedPin): boolean {
  return (
    a.title.toLowerCase() === b.title.toLowerCase() &&
    a.artist.toLowerCase() === b.artist.toLowerCase() &&
    getHaversineDistanceKm(a.lat, a.lng, b.lat, b.lng) < SAME_PLACE_KM
  );
}

function normalizeCategory(rawCategory: string): string {
  const upper = rawCategory.toUpperCase();
  if (upper.includes('LYRIC')) return 'LYRIC_MENTION';
  if (upper.includes('COVER') || upper.includes('ALBUM')) return 'ALBUM_COVER';
  if (upper.includes('TRIBUTE') || upper.includes('MURAL')) return 'TRIBUTE_MURAL';
  return 'HISTORIC_VENUE';
}

export function normalizeDatabaseRow(row: PinRow): NormalizedPin {
  const title = (row.title || 'Untitled Location').trim();

  return {
    id: row.id,
    title,
    artist: (row.artist || row.artist_name || 'Classic Rock Artist').trim(),
    category: normalizeCategory(row.category || ''),
    lat: Number(row.lat),
    lng: Number(row.lng),
    placeId: row.google_place_id || '',
    siteStatus: row.site_status || '',
    businessStatus: row.business_status || '',
    lyricOrContext:
      row.lore ||
      row.lyric_quote ||
      row.quote_or_context ||
      'Verified historic music landmark and cultural touchstone.',
    songOrAlbum: row.song_title || row.song_or_album || title,
    releaseYear: row.release_year || null,
    sceneTags: row.scene_tags || [],
    rawQuery: row.search_query || '',
    image_url: row.image_url || null,
    audio_preview_url: row.audio_preview_url || null,
    exactVerseTimestamp: row.exact_verse_timestamp || '0:00 (Featured Track)',
    exactVerseSeconds: row.exact_verse_seconds ?? 0,
    previewSeekSeconds: row.preview_seek_seconds ?? 0,
    wikiSlug: row.wiki_slug || undefined,
  };
}

export function getCategoryColor(category: string): string {
  const upper = (category || '').toUpperCase();
  if (upper.includes('LYRIC')) return '#3b82f6';
  if (upper.includes('COVER') || upper.includes('ALBUM')) return '#ec4899';
  if (upper.includes('VENUE')) return '#10b981';
  if (upper.includes('TRIBUTE') || upper.includes('MURAL')) return '#a855f7';
  return '#f59e0b';
}
