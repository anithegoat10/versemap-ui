export type PinCategory =
  | 'LYRIC_MENTION'
  | 'ALBUM_COVER'
  | 'RECORDING_STUDIO'
  | 'HISTORIC_VENUE'
  | 'TRIBUTE_MURAL'
  | 'PLAQUE_TRIBUTE';

export interface PhotoCredit {
  text: string;
  url: string | null;
}

/** What lists, cards and maps need. The long texts are in PinDetails. */
export interface NormalizedPin {
  id: string;
  /** As stored. Used for matching and duplicate checks. */
  title: string;
  /** The title without a trailing ("Song name"), for display. */
  name: string;
  artist: string;
  category: PinCategory;
  lat: number;
  lng: number;
  placeId: string;
  songOrAlbum: string;
  releaseYear: number | null;
  sceneTags: string[];
  rawQuery: string;
  city: string | null;
  country: string | null;
  neighborhood: string | null;
  streetAddress: string | null;
  photoUrl: string | null;
  coverUrl: string | null;
  audioUrl: string | null;
  /** Plain words such as "Open to visit". Never a raw database value. */
  visitorStatus: string | null;
  /** True when the coordinates mark a district, not the exact spot. */
  isApproximate: boolean;
  previewSeekSeconds: number;
}

/** One landmark in full, for its own page and Walk Mode. */
export interface PinDetails extends NormalizedPin {
  /** Null when the pin has no written story. */
  story: string | null;
  photoCredit: PhotoCredit | null;
  visitorTip: string | null;
  lyricExcerpt: string | null;
  /** Where the verse starts in the full song, such as "1:05 (Opening verse)". */
  verseTimestamp: string | null;
}

/** The columns added by migration 002. Lists leave the long ones out. */
export interface PlaceMetadata {
  city: string | null;
  country: string | null;
  neighborhood: string | null;
  street_address: string | null;
  place_image_url: string | null;
  place_image_attribution: string | null;
  visitor_status: string | null;
  visitor_tip: string | null;
  lyric_excerpt: string | null;
  granularity: string | null;
}

/** A row of the Supabase `pins` table, limited to the columns the app reads. */
export interface PinRow extends Partial<PlaceMetadata> {
  id: string;
  title: string | null;
  artist: string | null;
  /** Older rows name the artist, song and context here instead. */
  artist_name: string | null;
  song_or_album: string | null;
  quote_or_context?: string | null;
  category: string | null;
  lat: number | null;
  lng: number | null;
  google_place_id: string | null;
  site_status: string | null;
  business_status: string | null;
  lyric_quote?: string | null;
  song_title: string | null;
  release_year: number | null;
  scene_tags: string[] | null;
  search_query: string | null;
  image_url: string | null;
  audio_preview_url: string | null;
  lore?: string | null;
  exact_verse_timestamp?: string | null;
  exact_verse_seconds?: number | null;
  preview_seek_seconds: number | null;
  wiki_slug?: string | null;
}

/** A row of `pending_pins` after server-side normalization. */
export interface PendingPin extends PlaceMetadata {
  id: number;
  title: string;
  artist: string;
  category: string;
  lat: number;
  lng: number;
  google_place_id: string;
  site_status: string;
  business_status: string;
  lyric_quote: string;
  song_title: string;
  release_year: number | null;
  scene_tags: string[];
  search_query: string;
  image_url: string | null;
  audio_preview_url: string | null;
  confidence_score: number;
}

/** What a reviewer may correct before approving. Omitted fields keep the queued value. */
export interface PendingPinEdits {
  lat?: number;
  lng?: number;
  title?: string;
  street_address?: string;
  neighborhood?: string;
  city?: string;
  place_image_url?: string;
  lyric_quote?: string;
  visitor_tip?: string;
}

export interface AdminApiResponse {
  pins?: PendingPin[];
  alreadyLive?: boolean;
  error?: string;
}

export interface SpotifyExportTrackPayload {
  artist: string;
  song: string;
}

export interface SpotifyExportApiResponse {
  success?: boolean;
  playlistUrl?: string;
  playlistName?: string;
  matchedCount?: number;
  totalRequested?: number;
  error?: string;
  needsReconnect?: boolean;
}

export interface SpotifySessionResponse {
  authenticated?: boolean;
}

export interface SpotifyTopArtistItem {
  name: string;
  genres: string[];
}

export interface SpotifyPlaylistSummary {
  id: string;
  name: string;
  trackCount: number;
  imageUrl: string | null;
}

export interface SpotifyProfileTasteResponse {
  topArtists?: SpotifyTopArtistItem[];
  playlists?: SpotifyPlaylistSummary[];
  error?: string;
  needsReconnect?: boolean;
}

export interface SpotifyArtistFrequencyItem {
  artist: string;
  count: number;
}

export interface SpotifyPlaylistTracksResponse {
  playlistId?: string;
  tracks?: SpotifyExportTrackPayload[];
  artistFrequency?: SpotifyArtistFrequencyItem[];
  artistCounts?: Record<string, number>;
  totalRawItems?: number;
  error?: string;
  needsReconnect?: boolean;
}

export type TravelMode = 'WALKING' | 'DRIVING';

/** The way from one stop to the next. */
export interface RouteLeg {
  km: number;
  minutes: number;
  line: [lng: number, lat: number][];
}

export interface RouteApiResponse {
  legs?: RouteLeg[];
  error?: string;
}
export type RouteMatchTag = 'PLAYLIST_TRACK' | 'ARTIST_MATCH' | 'RECOMMENDED' | 'MANUAL';

export interface SmartStopMetadata {
  pinId: string;
  legDistanceKm: number;
  legTravelMinutes: number;
  dwellMinutes: number;
  matchTag: RouteMatchTag;
  matchLabel: string;
  score: number;
}

export interface RecommendedArtistSummary {
  artist: string;
  pinCount: number;
  reason: 'Your Taste' | 'Same Scene';
}

export interface SmartRouteSummary {
  startLabel: string;
  totalDurationMinutes: number;
  budgetMinutes: number;
  totalDistanceKm: number;
  totalTravelMinutes: number;
  totalDwellMinutes: number;
  travelMode: TravelMode;
  noticeMessage: string | null;
  sourceLabel: string;
}

export interface EraPreset {
  id: string;
  slug: string;
  label: string;
  years: string;
  description: string;
  center: { lat: number; lng: number };
}

export const ERA_PRESETS: EraPreset[] = [
  {
    id: 'GREENWICH_VILLAGE',
    slug: 'greenwich-village-folk',
    label: 'Greenwich Village folk',
    years: '1960 to 1966',
    description: 'Bob Dylan and the New York folk revival, from basket-house stages to the album-cover streets.',
    center: { lat: 40.7308, lng: -74.0027 },
  },
  {
    id: 'LAUREL_CANYON',
    slug: 'laurel-canyon',
    label: 'Laurel Canyon and Sunset Strip',
    years: '1967 to 1975',
    description: 'The Eagles and Southern California rock, from West Hollywood stages to the hills above them.',
    center: { lat: 34.085, lng: -118.39 },
  },
  {
    id: 'SWINGING_LONDON',
    slug: 'swinging-london',
    label: 'Swinging and psychedelic London',
    years: '1965 to 1977',
    description: 'The Beatles, Pink Floyd and Led Zeppelin, in the studios and halls where they worked.',
    center: { lat: 51.52, lng: -0.15 },
  },
];
