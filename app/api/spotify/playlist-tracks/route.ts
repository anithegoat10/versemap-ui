import { NextRequest, NextResponse, connection } from 'next/server';
import { cookies } from 'next/headers';

interface SpotifyArtistRef {
  id?: string;
  name?: string;
}

interface SpotifyTrackObject {
  id?: string;
  name?: string;
  type?: string;
  artists?: SpotifyArtistRef[];
}

interface SpotifyPlaylistEntry {
  is_local?: boolean;
  item?: SpotifyTrackObject | null;
  track?: SpotifyTrackObject | null;
}

interface SpotifyPlaylistItemsResponse {
  items?: (SpotifyPlaylistEntry | null)[];
  total?: number;
  limit?: number;
  offset?: number;
}

interface NormalizedTrackPair {
  artist: string;
  song: string;
}

interface ArtistFrequencyEntry {
  artist: string;
  count: number;
}

interface PlaylistTracksResponsePayload {
  playlistId: string;
  tracks: NormalizedTrackPair[];
  artistFrequency: ArtistFrequencyEntry[];
  artistCounts: Record<string, number>;
  totalRawItems: number;
}

function extractSpotifyErrorMessage(rawText: string, status: number): string {
  try {
    const parsed = JSON.parse(rawText);
    if (parsed && parsed.error && parsed.error.message) {
      if (status === 404) {
        return `Spotify (404): ${parsed.error.message}. Spotify-owned editorial playlists are unavailable on Personal-tier apps; pick a user-created playlist.`;
      }
      return `Spotify (${status}): ${parsed.error.message}`;
    }
  } catch (e) {
    // Fallback to raw text
  }
  if (status === 404) {
    return 'Spotify (404): Playlist items unavailable. Spotify-owned editorial playlists return 404 on Personal-tier apps; choose one of your own playlists.';
  }
  const snippet = rawText ? rawText.slice(0, 140) : 'Request rejected';
  return `Spotify (${status}): ${snippet}`;
}

async function fetchPlaylistPage(
  accessToken: string,
  playlistId: string,
  endpointName: 'items' | 'tracks',
  offset: number
): Promise<{
  ok: boolean;
  status: number;
  data: SpotifyPlaylistItemsResponse | null;
  errorText: string;
}> {
  try {
    const safeId = encodeURIComponent(playlistId);
    const url = `https://api.spotify.com/v1/playlists/${safeId}/${endpointName}?limit=100&offset=${offset}`;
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
        data: null,
        errorText: errText,
      };
    }

    const parsed = (await res.json()) as SpotifyPlaylistItemsResponse;
    return {
      ok: true,
      status: 200,
      data: parsed,
      errorText: '',
    };
  } catch (err: any) {
    console.error(`[Spotify Playlist ${endpointName} Fetch Error]:`, err);
    return {
      ok: false,
      status: 500,
      data: null,
      errorText: err && err.message ? String(err.message) : 'Network error',
    };
  }
}

export async function GET(req: NextRequest) {
  // Outside the try, so that the build does not catch and log Next.js skipping this route.
  await connection();
  try {
    const playlistIdRaw = req.nextUrl.searchParams.get('playlistId');
    const playlistId = playlistIdRaw ? playlistIdRaw.trim() : '';

    if (!playlistId) {
      return NextResponse.json(
        { error: 'Missing required playlistId query parameter.' },
        { status: 400 }
      );
    }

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

    // Call the 2026 /items endpoint first, falling back to /tracks if needed
    let activeEndpoint: 'items' | 'tracks' = 'items';
    let firstPage = await fetchPlaylistPage(accessToken, playlistId, 'items', 0);

    if (!firstPage.ok && (firstPage.status === 401 || firstPage.status === 403)) {
      return NextResponse.json(
        {
          error: extractSpotifyErrorMessage(firstPage.errorText, firstPage.status),
          needsReconnect: true,
        },
        { status: firstPage.status }
      );
    }

    if (
      !firstPage.ok &&
      (firstPage.status === 400 || firstPage.status === 404 || firstPage.status === 405)
    ) {
      const fallbackPage = await fetchPlaylistPage(accessToken, playlistId, 'tracks', 0);
      if (fallbackPage.ok) {
        activeEndpoint = 'tracks';
        firstPage = fallbackPage;
      } else if (fallbackPage.status === 401 || fallbackPage.status === 403) {
        return NextResponse.json(
          {
            error: extractSpotifyErrorMessage(fallbackPage.errorText, fallbackPage.status),
            needsReconnect: true,
          },
          { status: fallbackPage.status }
        );
      } else {
        return NextResponse.json(
          {
            error: extractSpotifyErrorMessage(firstPage.errorText, firstPage.status),
            needsReconnect: false,
          },
          { status: firstPage.status }
        );
      }
    }

    if (!firstPage.ok || !firstPage.data) {
      return NextResponse.json(
        {
          error: extractSpotifyErrorMessage(firstPage.errorText, firstPage.status),
          needsReconnect: false,
        },
        { status: firstPage.status || 500 }
      );
    }

    const collectedEntries: (SpotifyPlaylistEntry | null)[] = Array.isArray(firstPage.data.items)
      ? [...firstPage.data.items]
      : [];
    const totalReported =
      typeof firstPage.data.total === 'number' ? firstPage.data.total : collectedEntries.length;

    // Safely paginate up to 300 tracks via explicit offset (no reliance on next URL)
    let currentOffset = 100;
    const maxOffset = Math.min(totalReported, 300);

    while (
      currentOffset < maxOffset &&
      Array.isArray(firstPage.data.items) &&
      firstPage.data.items.length === 100
    ) {
      const nextPage = await fetchPlaylistPage(
        accessToken,
        playlistId,
        activeEndpoint,
        currentOffset
      );
      if (!nextPage.ok || !nextPage.data || !Array.isArray(nextPage.data.items)) {
        break;
      }
      if (nextPage.data.items.length === 0) {
        break;
      }
      for (let p = 0; p < nextPage.data.items.length; p = p + 1) {
        collectedEntries.push(nextPage.data.items[p]);
      }
      if (nextPage.data.items.length < 100) {
        break;
      }
      currentOffset = currentOffset + 100;
    }

    // Parse both entry.item (2026) and entry.track (legacy) shapes
    const seenTrackKeys: Record<string, boolean> = {};
    const dedupedTracks: NormalizedTrackPair[] = [];
    const artistCountByLower: Record<string, { display: string; count: number }> = {};

    for (let i = 0; i < collectedEntries.length; i = i + 1) {
      const entry = collectedEntries[i];
      if (!entry || entry.is_local === true) {
        continue;
      }

      const trackObj = entry.item || entry.track || null;
      if (!trackObj) {
        continue;
      }

      if (trackObj.type && trackObj.type !== 'track') {
        continue;
      }

      const songName = String(trackObj.name || '').trim();
      const rawArtists = Array.isArray(trackObj.artists) ? trackObj.artists : [];

      if (!songName || rawArtists.length === 0) {
        continue;
      }

      const primaryArtist = String((rawArtists[0] && rawArtists[0].name) || '').trim();
      if (!primaryArtist) {
        continue;
      }

      const dedupKey = `${primaryArtist.toLowerCase()}::${songName.toLowerCase()}`;
      if (seenTrackKeys[dedupKey]) {
        continue;
      }
      seenTrackKeys[dedupKey] = true;

      dedupedTracks.push({
        artist: primaryArtist,
        song: songName,
      });

      const countedInTrack: Record<string, boolean> = {};
      for (let a = 0; a < rawArtists.length; a = a + 1) {
        const artistName = String((rawArtists[a] && rawArtists[a].name) || '').trim();
        if (!artistName) {
          continue;
        }
        const artistLower = artistName.toLowerCase();
        if (countedInTrack[artistLower]) {
          continue;
        }
        countedInTrack[artistLower] = true;

        if (!artistCountByLower[artistLower]) {
          artistCountByLower[artistLower] = { display: artistName, count: 0 };
        }
        artistCountByLower[artistLower].count = artistCountByLower[artistLower].count + 1;
      }
    }

    const artistFrequency: ArtistFrequencyEntry[] = Object.keys(artistCountByLower)
      .map(function (key: string) {
        return {
          artist: artistCountByLower[key].display,
          count: artistCountByLower[key].count,
        };
      })
      .sort(function (a: ArtistFrequencyEntry, b: ArtistFrequencyEntry) {
        if (b.count !== a.count) {
          return b.count - a.count;
        }
        return a.artist.localeCompare(b.artist);
      });

    const artistCounts: Record<string, number> = {};
    for (let k = 0; k < artistFrequency.length; k = k + 1) {
      artistCounts[artistFrequency[k].artist] = artistFrequency[k].count;
    }

    const payload: PlaylistTracksResponsePayload = {
      playlistId: playlistId,
      tracks: dedupedTracks,
      artistFrequency: artistFrequency,
      artistCounts: artistCounts,
      totalRawItems: collectedEntries.length,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (err: any) {
    console.error('[Spotify Playlist Tracks Route Exception]:', err);
    return NextResponse.json(
      {
        error: 'Unexpected server error while loading playlist tracks.',
        needsReconnect: false,
      },
      { status: 500 }
    );
  }
}