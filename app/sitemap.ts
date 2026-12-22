import type { MetadataRoute } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { PINS_TAG, getPins } from '../lib/cachedPins';
import { listAllTrails } from '../lib/curatedTrails';
import { UNKNOWN_ARTIST, toSlug } from '../lib/discover';
import type { NormalizedPin } from '../lib/types';
import { supabase } from '../utils/supabase';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://versemap-ui.vercel.app';
const PAGE_SIZE = 1000;

/** When each pin last changed. Lists do not carry this, so it is read here. */
async function fetchDates(): Promise<Map<string, string>> {
  const dates = new Map<string, string>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error, status } = await supabase
      .from('pins')
      .select('id, updated_at, created_at')
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Could not load the sitemap dates: ${error.message} (HTTP ${status}).`);
    for (const row of data as { id: string; updated_at: string | null; created_at: string | null }[]) {
      const date = row.updated_at ?? row.created_at;
      if (date) dates.set(String(row.id), date);
    }
    if (data.length < PAGE_SIZE) return dates;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  'use cache';
  cacheLife('hours');
  cacheTag(PINS_TAG);

  const [pins, dates] = await Promise.all([getPins(), fetchDates()]);
  const entry = (path: string, about: NormalizedPin[]) => {
    const newest = about.map((pin) => dates.get(pin.id) ?? '').sort().at(-1);
    return { url: new URL(path, SITE).href, ...(newest ? { lastModified: new Date(newest) } : {}) };
  };
  /** One page per slug, dated by the newest pin on it. */
  const listGroups = (folder: string, getName: (pin: NormalizedPin) => string | null) => {
    const groups = new Map<string, NormalizedPin[]>();
    for (const pin of pins) {
      const slug = toSlug(getName(pin) ?? '');
      if (slug) groups.set(slug, [...(groups.get(slug) ?? []), pin]);
    }
    return [...groups].map(([slug, group]) => entry(`/${folder}/${slug}`, group));
  };

  return [
    entry('/', pins),
    entry('/explore', pins),
    entry('/trails', pins),
    { url: new URL('/suggest', SITE).href },
    ...listAllTrails(pins).map((trail) => entry(`/trails/${trail.slug}`, trail.stops)),
    ...listGroups('city', (pin) => pin.city),
    ...listGroups('artist', (pin) => (pin.artist === UNKNOWN_ARTIST ? null : pin.artist)),
    ...pins.map((pin) => entry(`/place/${pin.id}`, [pin])),
  ];
}
