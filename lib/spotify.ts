import { notify, notifyError } from './notice';
import { createStore } from './store';
import type {
  NormalizedPin,
  SpotifyExportApiResponse,
  SpotifyPlaylistSummary,
  SpotifyPlaylistTracksResponse,
  SpotifyProfileTasteResponse,
  SpotifySessionResponse,
  SpotifyTopArtistItem,
} from './types';

interface SpotifyState {
  isConnected: boolean;
  isLoading: boolean;
  needsReconnect: boolean;
  error: string | null;
  topArtists: SpotifyTopArtistItem[];
  playlists: SpotifyPlaylistSummary[];
}

export const spotifyStore = createStore<SpotifyState>({
  isConnected: false,
  isLoading: false,
  needsReconnect: false,
  error: null,
  topArtists: [],
  playlists: [],
});

const RETURN_KEY = 'versemap_return_to';

const LOGIN_ERRORS: Record<string, string> = {
  access_denied: 'Spotify was not connected because access was declined. You can try again any time.',
  missing_credentials: 'Spotify is not set up on this site yet. SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET need to be added.',
  token_exchange_failed: 'Spotify did not accept the sign-in. Try connecting again.',
};

/** Spotify answers 403 to accounts that are not on the app's short list of allowed users. */
const TURNED_AWAY =
  'Spotify did not let this account in (HTTP 403). Only a few invited accounts can connect for now. Pick your favorite artists instead.';

function update(change: Partial<SpotifyState>) {
  spotifyStore.set({ ...spotifyStore.get(), ...change });
}

/** Spotify always returns to the homepage, so remember where the visitor was. */
export function connectSpotify() {
  try {
    const { pathname, search, hash } = window.location;
    window.sessionStorage.setItem(RETURN_KEY, pathname + search + hash);
  } catch {
    // Without storage the visitor lands on the homepage instead. Nothing is lost.
  }
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- an API route that redirects to Spotify
  window.location.href = '/api/spotify/login';
}

/** Handles the return from Spotify. Gives back the page to go to, if it was not the homepage. */
export function readSpotifyReturn(): string | null {
  const url = new URL(window.location.href);
  const failure = url.searchParams.get('spotify_error');
  if (!failure && url.searchParams.get('spotify') !== 'connected') return null;

  if (failure) notifyError(LOGIN_ERRORS[failure] ?? `Spotify sign-in failed (${failure}). Try connecting again.`);
  else notify('Spotify is connected.');

  url.searchParams.delete('spotify');
  url.searchParams.delete('spotify_error');
  window.history.replaceState(null, '', url.pathname + url.search);

  try {
    const returnTo = window.sessionStorage.getItem(RETURN_KEY);
    window.sessionStorage.removeItem(RETURN_KEY);
    return returnTo && /^\/(?!\/)/.test(returnTo) && returnTo !== '/' ? returnTo : null;
  } catch {
    return null;
  }
}

export async function checkSpotify() {
  try {
    const response = await fetch('/api/spotify/export-playlist');
    const session: SpotifySessionResponse = await response.json();
    if (session.authenticated) await loadTaste();
  } catch {
    // Not connected is the normal state for most visitors, and Connect Spotify still works.
  }
}

export async function loadTaste() {
  update({ isConnected: true, isLoading: true, error: null, needsReconnect: false });
  try {
    const response = await fetch('/api/spotify/profile-taste', { cache: 'no-store' });
    const data: SpotifyProfileTasteResponse = await response.json();
    if (response.status === 401 || response.status === 403 || data.needsReconnect) {
      const isTurnedAway = response.status === 403 && !/scope/i.test(data.error ?? '');
      if (isTurnedAway) notifyError(TURNED_AWAY);
      expireSession(isTurnedAway ? TURNED_AWAY : data.error);
    } else if (!response.ok) {
      update({ isLoading: false, error: data.error ?? `Could not read your Spotify profile (HTTP ${response.status}).` });
    } else {
      update({ isLoading: false, topArtists: data.topArtists ?? [], playlists: data.playlists ?? [] });
    }
  } catch {
    update({ isLoading: false, error: 'Could not reach Spotify. Check your connection and try again.' });
  }
}

function expireSession(message?: string) {
  update({
    isLoading: false,
    needsReconnect: true,
    error: message ?? 'Your Spotify session has ended. Connect again to continue.',
    topArtists: [],
    playlists: [],
  });
}

export async function fetchPlaylistTracks(playlistId: string): Promise<SpotifyPlaylistTracksResponse> {
  try {
    const response = await fetch(`/api/spotify/playlist-tracks?playlistId=${encodeURIComponent(playlistId)}`, {
      cache: 'no-store',
    });
    const data: SpotifyPlaylistTracksResponse = await response.json();
    if (response.ok) return data;
    if (response.status === 401 || response.status === 403 || data.needsReconnect) expireSession(data.error);
    return { error: data.error ?? `Could not read that playlist (HTTP ${response.status}).` };
  } catch {
    return { error: 'Could not reach Spotify. Check your connection and try again.' };
  }
}

export async function exportPlaylist(stops: NormalizedPin[], name: string): Promise<SpotifyExportApiResponse> {
  try {
    const response = await fetch('/api/spotify/export-playlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tourName: name,
        tracks: stops.map((stop) => ({ artist: stop.artist, song: stop.songOrAlbum || stop.title })),
      }),
    });
    const data: SpotifyExportApiResponse = await response.json();
    if (response.ok && data.playlistUrl) return data;
    if (response.status === 401 || response.status === 403 || data.needsReconnect) expireSession(data.error);
    return { error: data.error ?? `Spotify did not create the playlist (HTTP ${response.status}).` };
  } catch {
    return { error: 'Could not reach Spotify. Check your connection and try again.' };
  }
}
