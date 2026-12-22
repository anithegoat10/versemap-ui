import type { NormalizedPin } from './types';

/** First and last year, both included. */
export type YearRange = readonly [from: number, to: number];

export const DECADES: { slug: string; label: string; range: YearRange }[] = [
  { slug: '1950s', label: '1950s', range: [1950, 1959] },
  { slug: '1960s', label: '1960s', range: [1960, 1969] },
  { slug: '1970s', label: '1970s', range: [1970, 1979] },
  { slug: '1980s', label: '1980s', range: [1980, 1989] },
  { slug: '1990s', label: '1990s+', range: [1990, 9999] },
];

/** The ends of the timeline: the 1950s to today, or further when a song is older or newer. */
export function getTimeline(pins: NormalizedPin[]): YearRange {
  const years = pins.map((pin) => pin.releaseYear).filter((year) => year !== null);
  return [
    years.reduce((a, b) => Math.min(a, b), 1950),
    years.reduce((a, b) => Math.max(a, b), new Date().getFullYear()),
  ];
}

/** Reads `decade=1960s` or `years=1964-1972`. Null means all years, also for anything unreadable. */
export function readYears({ decade, years }: { decade: string; years: string }): YearRange | null {
  const preset = DECADES.find(({ slug }) => slug === decade.toLowerCase().replace(/\+$/, '').trim());
  if (preset) return preset.range;
  const [, from, to] = years.match(/^(\d{4})-(\d{4})$/) ?? [];
  return from && Number(from) <= Number(to) ? [Number(from), Number(to)] : null;
}

/** The shortest address for a range on this timeline. */
export function writeYears([from, to]: YearRange, [first, last]: YearRange): { decade: string; years: string } {
  if (from <= first && last <= to) return { decade: '', years: '' };
  const preset = DECADES.find(({ range }) => range[0] === from && Math.min(range[1], last) === Math.min(to, last));
  return preset ? { decade: preset.slug, years: '' } : { decade: '', years: `${from}-${to}` };
}
