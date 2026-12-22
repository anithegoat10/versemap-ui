// The rules of the review queue, without React or network calls. Check: node components/triage/triage.check.mjs
import type { PendingPin, PendingPinEdits } from '../../lib/types';

/** Set by /api/suggest in scene_tags, because the queue API does not return other markers. */
export const COMMUNITY_TAG = 'community_submission';
export const CORRECTION_TAG = 'correction';

export interface Place {
  lat: number;
  lng: number;
}

const EXTRA_FIELDS = ['title', 'street_address', 'neighborhood', 'city', 'place_image_url'] as const;
const TEXT_FIELDS = [...EXTRA_FIELDS, 'visitor_tip', 'lyric_quote'] as const;
export type TextField = (typeof TEXT_FIELDS)[number];

/** The approve route ignores these, so they stay read-only until it accepts them. */
export const LOCKED_FIELDS: readonly TextField[] = EXTRA_FIELDS;

/** What the editor holds for one pin. Coordinates are text, in the form Google Maps copies. */
export type Draft = Record<TextField | 'coordinates', string>;
export type TriageEdits = PendingPinEdits & Partial<Record<TextField, string>>;

/** Reads "51.5320, -0.1774". Zero means that no position was found. */
export function readCoordinates(text: string): Place | null {
  const match = text.trim().match(/^\(?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\)?$/);
  if (!match) return null;
  const [lat, lng] = [Number(match[1]), Number(match[2])];
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && lat !== 0 && lng !== 0 ? { lat, lng } : null;
}

const SOURCE_LINE = /\n\nSource: (https?:\/\/\S+)$/;

/** Suggestions keep the visitor's link as the last line of the story. It is for the reviewer, not for the map. */
export function splitStory(pin: PendingPin): { story: string; sourceUrl: string | null } {
  const sourceUrl = isCommunity(pin) ? (pin.lyric_quote.match(SOURCE_LINE)?.[1] ?? null) : null;
  return { story: sourceUrl ? pin.lyric_quote.replace(SOURCE_LINE, '') : pin.lyric_quote, sourceUrl };
}

export function isCommunity(pin: PendingPin): boolean {
  return pin.scene_tags.includes(COMMUNITY_TAG);
}

/** A visitor's note about a pin that is already live. It can be cleared, never approved. */
export function isCorrection(pin: PendingPin): boolean {
  return isCommunity(pin) && pin.scene_tags.includes(CORRECTION_TAG);
}

export function getDraft(pin: PendingPin): Draft {
  return {
    title: pin.title,
    street_address: pin.street_address ?? '',
    neighborhood: pin.neighborhood ?? '',
    city: pin.city ?? '',
    place_image_url: pin.place_image_url ?? '',
    visitor_tip: pin.visitor_tip ?? '',
    lyric_quote: splitStory(pin).story,
    coordinates: pin.lat && pin.lng ? `${pin.lat}, ${pin.lng}` : '',
  };
}

/** Only what changed, so an untouched field keeps its stored value. A string is the reason it cannot be approved. */
export function readEdits(pin: PendingPin, draft: Draft): TriageEdits | string {
  if (isCorrection(pin)) return 'This is a report about a live landmark. Fix the landmark, then reject the report to clear it.';
  const place = readCoordinates(draft.coordinates);
  if (!place) return 'Set the coordinates first. Click the map, or enter them like 51.5320, -0.1774.';
  if (!draft.title.trim()) return 'Enter a title first.';
  if (draft.place_image_url.trim() && !/^https:\/\/\S+$/.test(draft.place_image_url.trim())) {
    return 'The photo address must start with https://.';
  }
  const edits: TriageEdits = place.lat !== pin.lat || place.lng !== pin.lng ? { ...place } : {};
  for (const field of TEXT_FIELDS) {
    const text = draft[field].trim();
    if (!LOCKED_FIELDS.includes(field) && text !== (pin[field] ?? '').trim()) edits[field] = text;
  }
  return edits;
}

/** The same bar as the pipeline: two paragraphs and 400 characters. */
function hasFullStory(pin: PendingPin): boolean {
  const { story } = splitStory(pin);
  return 400 <= story.length && 2 <= story.split('\n\n').filter((part) => part.trim()).length;
}

const GONE = /closed|demolished|building gone|DEMOLISHED_PLAQUE|CLOSED_PERMANENTLY/i;

// The pipeline writes its reasons to a report and not to the table, so they are worked out again from the row.
export const REASONS: { id: string; label: string; test: (pin: PendingPin) => boolean }[] = [
  { id: 'high', label: 'High score, 9 or more', test: (pin) => 9 <= pin.confidence_score },
  { id: 'low', label: 'Low score, 7 or less', test: (pin) => pin.confidence_score <= 7 },
  { id: 'story', label: 'No full story', test: (pin) => !isCorrection(pin) && !hasFullStory(pin) },
  {
    id: 'closed',
    label: 'Closed or demolished',
    test: (pin) => [pin.visitor_status, pin.site_status, pin.business_status].some((status) => GONE.test(status ?? '')),
  },
  { id: 'photo', label: 'Missing photo', test: (pin) => !isCorrection(pin) && !pin.place_image_url },
  { id: 'address', label: 'No street address', test: (pin) => !isCorrection(pin) && !pin.street_address },
  { id: 'position', label: 'No coordinates', test: (pin) => !isCorrection(pin) && !(pin.lat && pin.lng) },
  { id: 'community', label: 'From visitors', test: isCommunity },
];

export interface QueueFilters {
  city: string;
  artist: string;
  reason: string;
  query: string;
}

export const NO_FILTERS: QueueFilters = { city: '', artist: '', reason: '', query: '' };
/** The city filter for pins that have none. */
export const NO_CITY = 'No city';

export function getCity(pin: PendingPin): string {
  return pin.city?.trim() || NO_CITY;
}

/** `failedIds` are the pins whose decision could not be saved. They have their own filter. */
export function filterQueue(pins: PendingPin[], filters: QueueFilters, failedIds: string[] = []): PendingPin[] {
  const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean);
  const reason = REASONS.find(({ id }) => id === filters.reason);
  return pins.filter((pin) => {
    if (filters.city && getCity(pin) !== filters.city) return false;
    if (filters.artist && pin.artist !== filters.artist) return false;
    if (reason && !reason.test(pin)) return false;
    if (filters.reason === 'failed' && !failedIds.includes(String(pin.id))) return false;
    const text = [
      pin.title, pin.artist, pin.song_title, pin.city, pin.country, pin.neighborhood, pin.street_address, pin.lyric_quote,
    ].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Names with how often each one occurs, the most frequent first. */
export function countBy(pins: PendingPin[], getName: (pin: PendingPin) => string): [name: string, count: number][] {
  const counts = new Map<string, number>();
  for (const pin of pins) counts.set(getName(pin), (counts.get(getName(pin)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
