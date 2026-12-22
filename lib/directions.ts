import 'server-only';
import { readDirectionsLegs } from './routing';
import type { DirectionsResponse } from './routing';
import type { RouteLeg, TravelMode } from './types';

const TIMEOUT_MS = 8000;

export class RouteError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/**
 * Asks Mapbox every time. Mapbox Product Terms 2.10.1 (October 2026) forbid caching or storing Directions results,
 * so do not add a cache here or on the response of /api/route.
 */
export async function getStreetLegs(points: { lat: number; lng: number }[], mode: TravelMode): Promise<RouteLeg[]> {
  const path = points.map(({ lng, lat }) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(';');
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) throw new RouteError('NEXT_PUBLIC_MAPBOX_TOKEN is not set', 503);
  const profile = mode === 'WALKING' ? 'walking' : 'driving';
  const query = new URLSearchParams({ geometries: 'geojson', overview: 'false', steps: 'true', access_token: token });

  let res: Response;
  let body: DirectionsResponse;
  try {
    res = await fetch(`https://api.mapbox.com/directions/v5/mapbox/${profile}/${path}?${query}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await res.json();
  } catch {
    throw new RouteError('Mapbox did not answer', 504);
  }
  // Mapbox reports "no such route" with HTTP 200 and a code.
  if (body.code === 'NoRoute' || body.code === 'NoSegment') throw new RouteError('No street route joins these stops', 404);
  if (!res.ok) throw new RouteError(`Mapbox answered HTTP ${res.status}`, res.status === 429 ? 429 : 502);
  const legs = readDirectionsLegs(body);
  if (!legs) throw new RouteError('Mapbox sent an answer we could not read', 502);
  return legs;
}
