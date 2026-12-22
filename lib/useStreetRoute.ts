import { useEffect, useMemo, useState } from 'react';
import { MAX_STREET_STOPS, buildStraightLegs } from './routing';
import type { NormalizedPin, RouteApiResponse, RouteLeg, TravelMode } from './types';

interface StreetRoute {
  legs: RouteLeg[];
  /** `straight` when the legs are lines between the stops and their times are estimates. */
  status: 'loading' | 'street' | 'straight';
  /** Why there are no streets. */
  problem: string | null;
}

/** Follows the streets between the stops, or falls back to straight lines. */
export function useStreetRoute(stops: NormalizedPin[], mode: TravelMode): StreetRoute {
  const [answer, setAnswer] = useState<{ url: string; legs: RouteLeg[] | null; problem: string | null } | null>(null);
  const ids = stops.map((stop) => stop.id).join();
  const isTooLong = MAX_STREET_STOPS < stops.length;
  const url = stops.length < 2 || isTooLong ? null : `/api/route?mode=${mode.toLowerCase()}&stops=${ids}`;

  useEffect(() => {
    if (!url) return;
    const request = new AbortController();
    async function load(address: string) {
      try {
        const res = await fetch(address, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]) });
        const body: RouteApiResponse = await res.json();
        const problem = body.legs ? null : `${body.error ?? 'Street directions did not load.'} (HTTP ${res.status})`;
        setAnswer({ url: address, legs: body.legs ?? null, problem });
      } catch {
        if (!request.signal.aborted) {
          setAnswer({ url: address, legs: null, problem: 'Street directions did not load. Check your connection and reload.' });
        }
      }
    }
    load(url);
    return () => request.abort();
  }, [url]);

  const straight = useMemo(() => buildStraightLegs(stops, mode), [stops, mode]);
  if (!url) {
    const problem = isTooLong ? `Street directions cover up to ${MAX_STREET_STOPS} stops.` : null;
    return { legs: straight, status: 'straight', problem };
  }
  // An answer belongs to the stops and mode it was asked for.
  if (answer?.url !== url) return { legs: straight, status: 'loading', problem: null };
  return answer.legs
    ? { legs: answer.legs, status: 'street', problem: null }
    : { legs: straight, status: 'straight', problem: answer.problem };
}
