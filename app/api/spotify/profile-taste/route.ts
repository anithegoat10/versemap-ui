import { NextResponse, connection } from 'next/server';
import { cookies } from 'next/headers';

interface SpotifyImageObject {
  url: string;
  height?: number | null;
  width?: number | null;
}

interface SpotifyTopArtistRaw {
  id?: string;
  name?: string;
  genres?: string[];
}

interface SpotifyTopArtistsResponse {
  items?: SpotifyTopArtistRaw[];
}

interface SpotifyPlaylistCountObject {
  total?: number;
}

interface SpotifyPlaylistRaw {
  id?: string;
  name?: string;
  images?: SpotifyImageObject[] | null;
  items?: SpotifyPlaylistCountObject | null;
  tracks?: SpotifyPlaylistCountObject | null;
}

interface SpotifyPlaylistsResponse {
  items?: (SpotifyPlaylistRaw | null)[];
  total?: number;
}

interface NormalizedTopArtist {
  name: string;
  genres: string[];
}

interface NormalizedPlaylist {
  id: string;
  name: string;
  trackCount: number;
  imageUrl: string | null;
}

interface ProfileTasteSuccessPayload {
  topArtists: NormalizedTopArtist[];
  playlists: NormalizedPlaylist[];
}

function extractSpotifyErrorMessage(rawText: string, status: number): string {
  try {
    const parsed = JSON.parse(rawText);
    if (parsed && parsed.error && parsed.error.message) {
      return `Spotify (${status}): ${parsed.error.message}`;
    }
  } catch (e) {
    // Fallback to raw snippet
  }
  const snippet = rawText ? rawText.slice(0, 140) : 'Request rejected';
  return `Spotify (${status}): ${snippet}`;
}

async function fetchTopArtistsForRange(
  accessToken: string,
  timeRange: 'medium_term' | 'long_term'
): Promise<{
  ok: boolean;
  status: number;
  artists: NormalizedTopArtist[];
  errorText: string;
}> {
  try {
    const url = `https://api.spotify.com/v1/me/top/artists?limit=25&time_range=${timeRange}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        ok: false,
        status: res.status,
        artists: [],
        errorText: errText,
      };
    }

    const data = (await res.json()) as SpotifyTopArtistsResponse;
    const rawItems = Array.isArray(data.items) ? data.items : [];
    const normalized: NormalizedTopArtist[] = rawItems
      .filter(function (item: SpotifyTopArtistRaw) {
        return Boolean(item && item.name && item.name.trim() !== '');
      })
      .map(function (item: SpotifyTopArtistRaw) {
        return {
          name: String(item.name || '').trim(),
          genres: Array.isArray(item.genres) ? item.genres : [],
        };
      });

    return {
      ok: true,
      status: 200,
      artists: normalized,
      errorText: '',
    };
  } catch (err: any) {
    console.error('[Spotify Top Artists Exception]:', err);
    return {
      ok: false,
      status: 500,
      artists: [],
      errorText: err && err.message ? String(err.message) : 'Network failure',
    };
  }
}

export async function GET() {
  // Outside the try, so that the build does not catch and log Next.js skipping this route.
  await connection();
  try {
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get('spotify_access_token');
    const accessToken = tokenCookie ? tokenCookie.value : null;

    if (!accessToken) {
      return NextResponse.json(
        {
          error: 'Spotify session not found. Please connect Spotify.',
          needsReconnect: true,
        },
        { status: 401 }
      );
    }

    // 1. Fetch Top Artists (medium_term, falling back to long_term if empty)
    let artistsResult = await fetchTopArtistsForRange(accessToken, 'medium_term');

    if (!artistsResult.ok && (artistsResult.status === 401 || artistsResult.status === 403)) {
      return NextResponse.json(
        {
          error: extractSpotifyErrorMessage(artistsResult.errorText, artistsResult.status),
          needsReconnect: true,
        },
        { status: artistsResult.status }
      );
    }

    if (artistsResult.ok && artistsResult.artists.length === 0) {
      const longTermResult = await fetchTopArtistsForRange(accessToken, 'long_term');
      if (!longTermResult.ok && (longTermResult.status === 401 || longTermResult.status === 403)) {
        return NextResponse.json(
          {
            error: extractSpotifyErrorMessage(longTermResult.errorText, longTermResult.status),
            needsReconnect: true,
          },
          { status: longTermResult.status }
        );
      }
      if (longTermResult.ok) {
        artistsResult = longTermResult;
      }
    }

    // 2. Fetch Current User's Playlists (explicit offset=0, avoiding broken next links)
    let normalizedPlaylists: NormalizedPlaylist[] = [];
    try {
      const playlistsRes = await fetch(
        'https://api.spotify.com/v1/me/playlists?limit=30&offset=0',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: 'no-store',
        }
      );

      if (playlistsRes.status === 401 || playlistsRes.status === 403) {
        const plErrText = await playlistsRes.text();
        return NextResponse.json(
          {
            error: extractSpotifyErrorMessage(plErrText, playlistsRes.status),
            needsReconnect: true,
          },
          { status: playlistsRes.status }
        );
      }

      if (!playlistsRes.ok) {
        const plErrText = await playlistsRes.text();
        return NextResponse.json(
          {
            error: extractSpotifyErrorMessage(plErrText, playlistsRes.status),
            needsReconnect: false,
          },
          { status: playlistsRes.status }
        );
      }

      const playlistsData = (await playlistsRes.json()) as SpotifyPlaylistsResponse;
      const rawPlaylists = Array.isArray(playlistsData.items) ? playlistsData.items : [];

      normalizedPlaylists = rawPlaylists
        .filter(function (pl: SpotifyPlaylistRaw | null) {
          return Boolean(pl && pl.id && pl.name);
        })
        .map(function (pl: SpotifyPlaylistRaw | null) {
          const safePl = pl as SpotifyPlaylistRaw;
          let count = 0;
          if (safePl.items && typeof safePl.items.total === 'number') {
            count = safePl.items.total;
          } else if (safePl.tracks && typeof safePl.tracks.total === 'number') {
            count = safePl.tracks.total;
          }

          let imgUrl: string | null = null;
          if (
            Array.isArray(safePl.images) &&
            0 < safePl.images.length &&
            safePl.images[0] &&
            safePl.images[0].url
          ) {
            imgUrl = String(safePl.images[0].url);
          }

          return {
            id: String(safePl.id || ''),
            name: String(safePl.name || 'Untitled Playlist').trim(),
            trackCount: count,
            imageUrl: imgUrl,
          };
        });
    } catch (plExc: any) {
      console.error('[Spotify Playlists Exception]:', plExc);
      return NextResponse.json(
        {
          error: 'Network error while fetching your Spotify playlists.',
          needsReconnect: false,
        },
        { status: 500 }
      );
    }

    const payload: ProfileTasteSuccessPayload = {
      topArtists: artistsResult.ok ? artistsResult.artists : [],
      playlists: normalizedPlaylists,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (err: any) {
    console.error('[Spotify Profile Taste Route Exception]:', err);
    return NextResponse.json(
      {
        error: 'Unexpected server error while loading Spotify taste profile.',
        needsReconnect: false,
      },
      { status: 500 }
    );
  }
}