import 'server-only';
import { readDirectionsLegs } from './routing';
import type { DirectionsResponse } from './routing';
import type { RouteLeg, TravelMode } from './types';

/**
 * How long a route is reused, here and in the CDN. 0 switches both off.
 * Mapbox Product Terms 2.10.1 (October 2026) forbid storing Directions results, so clear this with Mapbox or set 0.
 */
export const ROUTE_CACHE_SECONDS = 24 * 60 * 60;
const MAX_ROUTES = 500;
const TIMEOUT_MS = 8000;

export class RouteError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// shortcut: one memory per server instance, the CDN header covers the rest; use a shared store if quota still runs out
const routes = new Map<string, { legs: Promise<RouteLeg[]>; expires: number }>();

/** Stop order is part of the key: the same stops in another order are another walk. */
export function getStreetLegs(points: { lat: number; lng: number }[], mode: TravelMode): Promise<RouteLeg[]> {
  const path = points.map(({ lng, lat }) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(';');
  const key = `${mode} ${path}`;
  const known = routes.get(key);
  if (known && Date.now() < known.expires) return known.legs;

  const legs = requestLegs(path, mode);
  routes.delete(key);
  routes.set(key, { legs, expires: Date.now() + ROUTE_CACHE_SECONDS * 1000 });
  if (MAX_ROUTES < routes.size) routes.delete(routes.keys().next().value as string);
  // A failure is never remembered, so the next visit tries again.
  legs.catch(() => {
    if (routes.get(key)?.legs === legs) routes.delete(key);
  });
  return legs;
}

async function requestLegs(path: string, mode: TravelMode): Promise<RouteLeg[]> {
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
