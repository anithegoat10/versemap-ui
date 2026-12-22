// Trails with their own text. Kept out of discover.ts so that the browser does not download the JSON.
import drafts from './curated-trails.json' with { type: 'json' };
import { MIN_TRAIL_STOPS, listTrails } from './discover';
import type { Trail } from './discover';
import { calculateTotalRouteDistanceKm } from './routing';
import type { NormalizedPin } from './types';

/** What is read from a trail in the pipeline's `trails-draft-*.json`. Its other fields are ignored. */
export interface CuratedTrail {
  slug: string;
  title: string;
  years: string | null;
  description: string;
  stops: { id: string; transition: string }[];
}

/** Null when too few of its stops are still on the map. */
export function resolveTrail(draft: CuratedTrail, pins: NormalizedPin[]): Trail | null {
  const byId = new Map(pins.map((pin) => [pin.id, pin]));
  const stops = draft.stops.map(({ id }) => byId.get(id)).filter((pin) => pin !== undefined);
  if (stops.length < MIN_TRAIL_STOPS) return null;
  const transitions: Record<string, string> = {};
  draft.stops.forEach(({ id, transition }, index) => {
    // A transition also describes the stop before it, so it only makes sense when that one is there.
    const isAfterMissing = 0 < index && !byId.has(draft.stops[index - 1].id);
    if (byId.has(id) && !isAfterMissing) transitions[id] = transition;
  });
  const { slug, title, years, description } = draft;
  return { slug, title, years, description, stops, distanceKm: calculateTotalRouteDistanceKm(stops), transitions };
}

/** Curated trails first, then the ones made from the pins. A curated trail replaces one with the same slug. */
export function listAllTrails(pins: NormalizedPin[], curated: CuratedTrail[] = drafts): Trail[] {
  const picked = curated.map((draft) => resolveTrail(draft, pins)).filter((trail) => trail !== null);
  const taken = new Set(picked.map((trail) => trail.slug));
  return [...picked, ...listTrails(pins).filter((trail) => !taken.has(trail.slug))];
}
