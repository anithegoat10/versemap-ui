import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getPin, getPins } from '../../../lib/cachedPins';
import { RouteError, getStreetLegs } from '../../../lib/directions';
import { MAX_STREET_STOPS } from '../../../lib/routing';
import type { NormalizedPin, RouteApiResponse } from '../../../lib/types';

/** Mapbox does not allow its routes to be cached. See lib/directions.ts. */
const NO_STORE = { 'Cache-Control': 'no-store' };

function fail(error: string, status: number) {
  return NextResponse.json<RouteApiResponse>({ error }, { status, headers: NO_STORE });
}

/** GET /api/route?mode=walking&stops=id1,id2. Takes ids, not coordinates, so it only spends quota on our own pins. */
export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get('mode');
  const ids = (request.nextUrl.searchParams.get('stops') ?? '').split(',').filter(Boolean);
  if (mode !== 'walking' && mode !== 'driving') return fail('mode must be walking or driving.', 400);
  if (ids.length < 2 || MAX_STREET_STOPS < ids.length) {
    return fail(`stops must list 2 to ${MAX_STREET_STOPS} landmarks.`, 400);
  }

  try {
    const pins = await getPins();
    // A pin the list leaves out as a duplicate can still be on an older trip.
    const stops = await Promise.all(ids.map((id) => pins.find((pin) => pin.id === id) ?? getPin(id)));
    if (stops.includes(null)) return fail('One of these landmarks is no longer on the map.', 404);
    const legs = await getStreetLegs(stops as NormalizedPin[], mode === 'walking' ? 'WALKING' : 'DRIVING');
    return NextResponse.json<RouteApiResponse>({ legs }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof RouteError) return fail(`${error.message}.`, error.status);
    console.error('[route]', error);
    return fail('The landmarks for this route could not be read.', 502);
  }
}
