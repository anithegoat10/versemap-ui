import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

interface TrackExportItem {
  artist: string;
  song: string;
  title?: string;
}

interface ExportPlaylistRequestBody {
  tracks: TrackExportItem[];
  tourName?: string;
}

interface SpotifyTrackSearchItem {
  uri: string;
  name: string;
}

interface SpotifySearchResponse {
  tracks?: {
    items?: SpotifyTrackSearchItem[];
  };
}

interface SpotifyCreatedPlaylistResponse {
  id: string;
  name: string;
  external_urls?: {
    spotify?: string;
  };
}

function cleanSearchTerm(raw: string): string {
  if (!raw) {
    return '';
  }
  return raw
    .replace(/\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/["'“”‘’]/g, '')
    .trim();
}

function extractSpotifyErrorMessage(rawText: string, status: number): string {
  try {
    const parsed = JSON.parse(rawText);
    if (parsed && parsed.error && parsed.error.message) {
      return `Spotify (${status}): ${parsed.error.message}`;
    }
  } catch (e) {
    // Fallback to raw text
  }
  return `Spotify (${status}): ${rawText.slice(0, 120) || 'Request rejected'}`;
}

function isAuthFailure(status: number): boolean {
  return status === 401 || status === 403;
}

async function searchSingleSpotifyTrackUri(
  accessToken: string,
  artist: string,
  song: string
): Promise<string | null> {
  const cleanArtist = cleanSearchTerm(artist);
  const cleanSong = cleanSearchTerm(song);

  if (!cleanArtist && !cleanSong) {
    return null;
  }

  const queriesToTry: string[] = [];
  if (cleanSong && cleanArtist) {
    queriesToTry.push(`track:${cleanSong} artist:${cleanArtist}`);
    queriesToTry.push(`${cleanArtist} ${cleanSong}`);
  } else {
    queriesToTry.push(cleanSong || cleanArtist);
  }

  for (let i = 0; i < queriesToTry.length; i = i + 1) {
    const queryStr = queriesToTry[i];
    try {
      const searchParams = new URLSearchParams({
        q: queryStr,
        type: 'track',
        limit: '1',
      });

      const response = await fetch(
        `https://api.spotify.com/v1/search?${searchParams.toString()}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: 'no-store',
        }
      );

      if (!response.ok) {
        continue;
      }

      const data = (await response.json()) as SpotifySearchResponse;
      const items = data.tracks && data.tracks.items ? data.tracks.items : [];
      if (items.length > 0 && items[0].uri) {
        return items[0].uri;
      }
    } catch (searchErr: any) {
      console.warn(`[Spotify Track Search Warning] Failed for "${queryStr}":`, searchErr);
      continue;
    }
  }

  return null;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get('spotify_access_token');
    const isAuthenticated = Boolean(tokenCookie && tokenCookie.value);
    return NextResponse.json({ authenticated: isAuthenticated }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get('spotify_access_token');
    const accessToken = tokenCookie ? tokenCookie.value : null;

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Connect Spotify first, then export again.', needsReconnect: true },
        { status: 401 }
      );
    }

    const body = (await req.json()) as ExportPlaylistRequestBody;
    const rawTracks = Array.isArray(body.tracks) ? body.tracks : [];

    if (rawTracks.length === 0) {
      return NextResponse.json(
        { error: 'There are no stops to export yet. Add at least one landmark first.' },
        { status: 400 }
      );
    }

    // 1. Verify active Spotify session
    const meResponse = await fetch('https://api.spotify.com/v1/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    if (meResponse.status === 401) {
      return NextResponse.json(
        { error: 'Your Spotify session has ended. Connect again to export.', needsReconnect: true },
        { status: 401 }
      );
    }

    if (!meResponse.ok) {
      const meErrText = await meResponse.text();
      console.error('[Spotify Profile Error]:', meResponse.status, meErrText);
      return NextResponse.json(
        {
          error: extractSpotifyErrorMessage(meErrText, meResponse.status),
          needsReconnect: isAuthFailure(meResponse.status),
        },
        { status: meResponse.status }
      );
    }

    // 2. Search Spotify for each { artist, song } pair
    const matchedUris: string[] = [];
    const seenUris: Record<string, boolean> = {};

    for (let i = 0; i < rawTracks.length; i = i + 1) {
      const item = rawTracks[i];
      const artistName = String(item.artist || '').trim();
      const songName = String(item.song || item.title || '').trim();

      try {
        const uri = await searchSingleSpotifyTrackUri(accessToken, artistName, songName);
        if (uri && !seenUris[uri]) {
          seenUris[uri] = true;
          matchedUris.push(uri);
        }
      } catch (trackErr: any) {
        console.warn(
          `[Spotify Export] Skipping failed track lookup for ${artistName} - ${songName}:`,
          trackErr
        );
        continue;
      }
    }

    if (matchedUris.length === 0) {
      return NextResponse.json(
        { error: 'Spotify has no matching songs for these stops.' },
        { status: 404 }
      );
    }

    // 3. Create playlist via the 2026 /v1/me/playlists endpoint
    const formattedDate = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const playlistName = body.tourName
      ? body.tourName
      : `VerseMap trip: ${formattedDate}`;

    const createPlaylistResponse = await fetch('https://api.spotify.com/v1/me/playlists', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: playlistName,
        description:
          'Made with VerseMap: songs matched to the places you can visit.',
        public: false,
      }),
      cache: 'no-store',
    });

    if (!createPlaylistResponse.ok) {
      const createErrText = await createPlaylistResponse.text();
      console.error(
        '[Spotify Create Playlist Error]:',
        createPlaylistResponse.status,
        createErrText
      );
      return NextResponse.json(
        {
          error: extractSpotifyErrorMessage(createErrText, createPlaylistResponse.status),
          needsReconnect: isAuthFailure(createPlaylistResponse.status),
        },
        { status: createPlaylistResponse.status }
      );
    }

    const createdPlaylist =
      (await createPlaylistResponse.json()) as SpotifyCreatedPlaylistResponse;

    // 4. Add Track URIs via the 2026 /v1/playlists/{id}/items endpoint
    const addTracksResponse = await fetch(
      `https://api.spotify.com/v1/playlists/${encodeURIComponent(createdPlaylist.id)}/items`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          uris: matchedUris,
        }),
        cache: 'no-store',
      }
    );

    if (!addTracksResponse.ok) {
      const addErrText = await addTracksResponse.text();
      console.error(
        '[Spotify Add Items Error]:',
        addTracksResponse.status,
        addErrText
      );
      return NextResponse.json(
        {
          error: extractSpotifyErrorMessage(addErrText, addTracksResponse.status),
          needsReconnect: isAuthFailure(addTracksResponse.status),
        },
        { status: addTracksResponse.status }
      );
    }

    const playlistUrl =
      createdPlaylist.external_urls && createdPlaylist.external_urls.spotify
        ? createdPlaylist.external_urls.spotify
        : `https://open.spotify.com/playlist/${createdPlaylist.id}`;

    return NextResponse.json(
      {
        success: true,
        playlistUrl: playlistUrl,
        playlistName: createdPlaylist.name,
        matchedCount: matchedUris.length,
        totalRequested: rawTracks.length,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('[Spotify Export Route Exception]:', err);
    return NextResponse.json(
      { error: 'Unexpected server error while exporting Spotify playlist.' },
      { status: 500 }
    );
  }
}