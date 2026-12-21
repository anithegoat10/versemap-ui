import { NextRequest, NextResponse } from 'next/server';

const SPOTIFY_SCOPES: string[] = [
  'playlist-modify-public',
  'playlist-modify-private',
  'user-read-private',
  'user-read-email',
  'user-top-read',
  'playlist-read-private',
  'playlist-read-collaborative',
];

function resolveRedirectUri(req: NextRequest): string {
  const configuredUri = process.env.SPOTIFY_REDIRECT_URI;
  const origin = req.nextUrl.origin;

  if (configuredUri) {
    const isLocalOrigin = origin.includes('localhost') || origin.includes('127.0.0.1');
    const isLocalConfig = configuredUri.includes('localhost') || configuredUri.includes('127.0.0.1');
    if (isLocalOrigin === isLocalConfig) {
      return configuredUri.trim();
    }
  }

  if (origin.includes('localhost')) {
    return `${origin.replace('localhost', '127.0.0.1')}/api/spotify/callback`;
  }

  return `${origin}/api/spotify/callback`;
}

export async function GET(req: NextRequest) {
  try {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    if (!clientId) {
      return NextResponse.json(
        { error: 'Missing SPOTIFY_CLIENT_ID in environment variables.' },
        { status: 500 }
      );
    }

    const redirectUri = resolveRedirectUri(req);
    const scopeString = SPOTIFY_SCOPES.join(' ');

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId.trim(),
      scope: scopeString,
      redirect_uri: redirectUri,
      show_dialog: 'true',
    });

    const spotifyAuthUrl = `https://accounts.spotify.com/authorize?${params.toString()}`;
    return NextResponse.redirect(spotifyAuthUrl);
  } catch (err: any) {
    console.error('[Spotify Login Error]:', err);
    return NextResponse.json(
      { error: 'Failed to initialize Spotify login flow.' },
      { status: 500 }
    );
  }
}