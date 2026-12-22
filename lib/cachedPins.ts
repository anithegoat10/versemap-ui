import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { normalizeDatabaseRow } from './pinData';
import { fetchPin, fetchPins } from './pins';
import type { NormalizedPin } from './types';

/** Cleared when a pin is approved in /admin-triage. */
export const PINS_TAG = 'pins';

export async function getPins(): Promise<NormalizedPin[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag(PINS_TAG);
  return fetchPins();
}

export async function getPin(id: string): Promise<NormalizedPin | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(PINS_TAG);
  const listed = (await getPins()).find((pin) => pin.id === id);
  if (listed) return listed;
  if (!/^[\w-]{1,64}$/.test(id)) return null;
  const row = await fetchPin(id);
  return row?.lat && row.lng ? normalizeDatabaseRow(row) : null;
}
