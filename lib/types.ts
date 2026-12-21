export interface NormalizedPin {
  id: string | number;
  title: string;
  artist: string;
  category: string;
  lat: number;
  lng: number;
  displayLat?: number;
  displayLng?: number;
  placeId: string;
  siteStatus: string;
  businessStatus: string;
  lyricOrContext: string;
  songOrAlbum: string;
  releaseYear: number | null;
  sceneTags: string[];
  rawQuery: string;
  image_url: string | null;
  audio_preview_url: string | null;
  exactVerseTimestamp?: string;
  exactVerseSeconds?: number;
  previewSeekSeconds?: number;
  wikiSlug?: string;
}

/** A row of the Supabase `pins` table, limited to the columns the app reads. */
export interface PinRow {
  id: string;
  title: string | null;
  artist: string | null;
  /** Older rows name the artist, song and context here instead. */
  artist_name: string | null;
  song_or_album: string | null;
  quote_or_context: string | null;
  category: string | null;
  lat: number | null;
  lng: number | null;
  google_place_id: string | null;
  site_status: string | null;
  business_status: string | null;
  lyric_quote: string | null;
  song_title: string | null;
  release_year: number | null;
  scene_tags: string[] | null;
  search_query: string | null;
  image_url: string | null;
  audio_preview_url: string | null;
  lore: string | null;
  exact_verse_timestamp: string | null;
  exact_verse_seconds: number | null;
  preview_seek_seconds: number | null;
  wiki_slug: string | null;
}

/** A row of `pending_pins` after server-side normalization. */
export interface PendingPin {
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

export interface AdminApiResponse {
  pins?: PendingPin[];
  alreadyLive?: boolean;
  error?: string;
}

export interface ViewportBounds {
  north: number;
  south: number;
  east: number;
  west: number;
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

export interface CityHubPreset {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

export interface TimeBudgetPreset {
  minutes: number;
  shortLabel: string;
  fullLabel: string;
}

export const TOUR_STORAGE_KEY = 'versemap_tour_bus_ids';

export const ERA_PRESETS = [
  {
    id: 'ALL',
    label: 'All Eras (Global View)',
    description: 'All geocoded music history pins',
    center: { lat: 40.0, lng: -30.0, zoom: 2.2 },
  },
  {
    id: 'GREENWICH_VILLAGE',
    label: 'Greenwich Village Folk (1960–1966)',
    description: 'Bob Dylan & the NYC Folk Revival',
    center: { lat: 40.7308, lng: -74.0027, zoom: 13.5 },
  },
  {
    id: 'LAUREL_CANYON',
    label: 'Laurel Canyon & Sunset Strip (1967–1975)',
    description: 'The Eagles & Southern California Rock',
    center: { lat: 34.085, lng: -118.39, zoom: 10.5 },
  },
  {
    id: 'SWINGING_LONDON',
    label: 'Swinging & Psychedelic London (1965–1977)',
    description: 'The Beatles, Pink Floyd & Led Zeppelin',
    center: { lat: 51.52, lng: -0.15, zoom: 11.2 },
  },
];
