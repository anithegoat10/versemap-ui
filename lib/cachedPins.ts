import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { normalizeDatabaseRow } from './pinData';
import { fetchPin, fetchPins, fetchStoryIds } from './pins';
import type { NormalizedPin, PinDetails } from './types';

/** Cleared when a pin is approved in /admin-triage. */
export const PINS_TAG = 'pins';

export async function getPins(): Promise<NormalizedPin[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag(PINS_TAG);
  return fetchPins();
}

/** Which landmarks have a written story. */
export async function getStoryIds(): Promise<string[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag(PINS_TAG);
  return fetchStoryIds();
}

export async function getPin(id: string): Promise<PinDetails | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(PINS_TAG);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const row = await fetchPin(id);
  return row?.lat && row.lng ? normalizeDatabaseRow(row) : null;
}
