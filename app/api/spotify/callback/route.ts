import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  scope: string;
  expires_in: number;
  refresh_token?: string;
}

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

  return `${origin}/api/spotify/callback`;
}

export async function GET(req: NextRequest) {
  const redirectUri = resolveRedirectUri(req);
  const origin = new URL(redirectUri).origin;
  const code = req.nextUrl.searchParams.get('code');
  const errorParam = req.nextUrl.searchParams.get('error');

  if (errorParam || !code) {
    return NextResponse.redirect(`${origin}/?spotify_error=access_denied`);
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/?spotify_error=missing_credentials`);
  }

  try {
    const basicAuth = Buffer.from(`${clientId.trim()}:${clientSecret.trim()}`).toString('base64');

    const bodyParams = new URLSearchParams({
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: redirectUri,
    });

    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams.toString(),
      cache: 'no-store',
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error('[Spotify Token Exchange Failed]:', errorText);
      return NextResponse.redirect(`${origin}/?spotify_error=token_exchange_failed`);
    }

    const tokenData = (await tokenResponse.json()) as SpotifyTokenResponse;
    const maxAgeSeconds = tokenData.expires_in ? Number(tokenData.expires_in) : 3600;
    const isProduction = process.env.NODE_ENV === 'production';

    const cookieStore = await cookies();

    cookieStore.set('spotify_access_token', tokenData.access_token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: maxAgeSeconds,
    });

    cookieStore.set('spotify_connected', 'true', {
      httpOnly: false,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: maxAgeSeconds,
    });

    return NextResponse.redirect(`${origin}/?spotify=connected`);
  } catch (err: any) {
    console.error('[Spotify Callback Exception]:', err);
    return NextResponse.redirect(`${origin}/?spotify_error=unexpected_callback_error`);
  }
}