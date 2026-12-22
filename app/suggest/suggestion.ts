// What a visitor may send. The form and /api/suggest use the same rules. Check: node app/suggest/suggestion.check.mjs
import type { PinCategory } from '../../lib/types';

export const PLACE_KINDS: Record<PinCategory, string> = {
  LYRIC_MENTION: 'A place named in a song',
  ALBUM_COVER: 'An album cover spot',
  RECORDING_STUDIO: 'A recording studio',
  HISTORIC_VENUE: 'A venue or historic address',
  TRIBUTE_MURAL: 'A mural or tribute',
  PLAQUE_TRIBUTE: 'A plaque',
};

export interface Suggestion {
  type: 'landmark';
  place: string;
  category: PinCategory;
  artist: string;
  song: string;
  city: string;
  address: string;
  why: string;
  sourceUrl: string;
}

export interface Correction {
  type: 'correction';
  pinId: string;
  why: string;
  sourceUrl: string;
}

export type FieldErrors = Partial<Record<keyof Suggestion | keyof Correction, string>>;

export interface SuggestApiResponse {
  error?: string;
  fields?: FieldErrors;
}

export const LIMITS = { place: 120, artist: 120, song: 160, city: 80, address: 200, why: 3000, sourceUrl: 500 };
const MIN_WHY = 20;

const MISSING = {
  place: 'Enter the name of the place.',
  artist: 'Enter the artist or band.',
  song: 'Enter the song or album.',
  city: 'Enter the city or town.',
  address: 'Enter the street address, or the nearest corner.',
};

function isWebAddress(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text) && URL.canParse(text);
}

/** Returns the cleaned submission, or a message for each field that needs work. */
export function readSuggestion(body: unknown): { value: Suggestion | Correction } | { fields: FieldErrors } {
  const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const fields: FieldErrors = {};
  const readLine = (key: keyof typeof LIMITS): string => {
    const text = typeof input[key] === 'string' ? input[key].replace(/\s+/g, ' ').trim() : '';
    if (LIMITS[key] < text.length) fields[key] = `Use at most ${LIMITS[key]} characters.`;
    else if (!text && key in MISSING) fields[key] = MISSING[key as keyof typeof MISSING];
    return text;
  };

  const why = typeof input.why === 'string' ? input.why.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : '';
  if (why.length < MIN_WHY) fields.why = `Write at least ${MIN_WHY} characters.`;
  else if (LIMITS.why < why.length) fields.why = `Use at most ${LIMITS.why} characters.`;
  const sourceUrl = readLine('sourceUrl');
  if (sourceUrl && !fields.sourceUrl && !isWebAddress(sourceUrl)) {
    fields.sourceUrl = 'Enter a full web address that starts with https://.';
  }

  let value: Suggestion | Correction;
  if (input.type === 'correction') {
    const pinId = typeof input.pinId === 'string' ? input.pinId : '';
    if (!/^[0-9a-f-]{36}$/i.test(pinId)) fields.pinId = 'Choose the landmark.';
    value = { type: 'correction', pinId, why, sourceUrl };
  } else {
    const category = input.category as PinCategory;
    if (typeof category !== 'string' || !Object.hasOwn(PLACE_KINDS, category)) fields.category = 'Choose what kind of place it is.';
    value = {
      type: 'landmark',
      place: readLine('place'),
      category,
      artist: readLine('artist'),
      song: readLine('song'),
      city: readLine('city'),
      address: readLine('address'),
      why,
      sourceUrl,
    };
  }
  return Object.keys(fields).length ? { fields } : { value };
}
