'use client';

import Link from 'next/link';
import { connectSpotify, spotifyStore } from '../lib/spotify';

/** Connects Spotify, or leads to the trail builder once it is connected. */
export default function SpotifyButton({ className = '' }: { className?: string }) {
  const isReady = spotifyStore.use((state) => state.isConnected && !state.needsReconnect);
  return isReady ? (
    <Link href="/trails#build" className={`btn ${className}`}>
      Build my trail
    </Link>
  ) : (
    <button type="button" onClick={connectSpotify} className={`btn ${className}`}>
      Connect Spotify
    </button>
  );
}

/** The same trail builder without Spotify, which only lets a few invited accounts connect. */
export function PickArtistsLink({ className = '' }: { className?: string }) {
  const isReady = spotifyStore.use((state) => state.isConnected && !state.needsReconnect);
  if (isReady) return null;
  return (
    <Link href="/trails#build" className={`btn ${className}`}>
      Pick your favorite artists
    </Link>
  );
}
