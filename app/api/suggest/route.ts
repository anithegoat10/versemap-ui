import { NextResponse } from 'next/server';
import { COMMUNITY_TAG, CORRECTION_TAG } from '../../../components/triage/triage';
import { getPin } from '../../../lib/cachedPins';
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { readSuggestion } from '../../suggest/suggestion';
import type { Correction, SuggestApiResponse, Suggestion } from '../../suggest/suggestion';

const MAX_BODY = 12_000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;

// shortcut: counted per server instance, so a busy site allows a little more; move to a shared store if spam gets through
const recent = new Map<string, number[]>();

function isOverLimit(ip: string): boolean {
  const now = Date.now();
  for (const [key, times] of recent) {
    const fresh = times.filter((time) => now - time < WINDOW_MS);
    if (fresh.length) recent.set(key, fresh);
    else recent.delete(key);
  }
  const times = recent.get(ip) ?? [];
  if (MAX_PER_WINDOW <= times.length) return true;
  recent.set(ip, [...times, now]);
  return false;
}

function reply(body: SuggestApiResponse, status: number) {
  return NextResponse.json<SuggestApiResponse>(body, { status });
}

/** The row for the review queue, or null when the landmark to correct does not exist. */
async function buildRow(sent: Suggestion | Correction) {
  const story = sent.sourceUrl ? `${sent.why}\n\nSource: ${sent.sourceUrl}` : sent.why;
  // No position: the columns do not accept null, and the queue refuses to approve 0, 0 until a reviewer sets one.
  const shared = {
    lat: 0,
    lng: 0,
    google_place_id: '',
    site_status: 'INTACT_PUBLIC',
    business_status: 'INTACT_PUBLIC',
    visitor_status: 'View from the street',
    lyric_quote: story,
    confidence_score: 5,
  };
  if (sent.type === 'landmark') {
    return {
      ...shared,
      title: sent.place,
      artist: sent.artist,
      category: sent.category,
      song_title: sent.song,
      city: sent.city,
      street_address: sent.address,
      search_query: `${sent.place}, ${sent.city}`,
      scene_tags: [COMMUNITY_TAG],
    };
  }
  const pin = await getPin(sent.pinId);
  return (
    pin && {
      ...shared,
      title: `Correction: ${pin.title}`,
      artist: pin.artist,
      category: pin.category,
      song_title: pin.songOrAlbum,
      city: pin.city,
      street_address: pin.streetAddress,
      search_query: `/place/${pin.id}`,
      scene_tags: [COMMUNITY_TAG, CORRECTION_TAG],
    }
  );
}

/** Public. Adds one row to the review queue and never touches `pins`. */
export async function POST(req: Request) {
  let body: unknown;
  try {
    const text = await req.text();
    if (MAX_BODY < text.length) return reply({ error: 'This is too long. Shorten the text and send it again.' }, 413);
    body = JSON.parse(text);
  } catch {
    return reply({ error: 'The form could not be read. Reload the page and try again.' }, 400);
  }

  // People never see this field, so only a bot fills it in. It gets the same answer as everyone else.
  if ((body as { website?: unknown } | null)?.website) return reply({}, 201);

  const result = readSuggestion(body);
  if ('fields' in result) return reply({ error: 'Check the marked fields.', fields: result.fields }, 400);

  // Vercel sets this header itself, so a visitor cannot fake it there.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (isOverLimit(ip)) {
    return reply({ error: 'You have sent several suggestions in a short time. Wait 10 minutes, then send this one again.' }, 429);
  }

  try {
    const row = await buildRow(result.value);
    if (!row) return reply({ error: 'Check the marked fields.', fields: { pinId: 'This landmark is no longer on the map.' } }, 400);

    // The service role, because visitors have no access to this table. Only checked values get here.
    const queue = getSupabaseAdmin().from('pending_pins');
    let { error } = await queue.insert({ ...row, source: 'community_submission' });
    // Until the source column exists, the tag alone marks the row.
    if (error?.code === 'PGRST204' && error.message.includes("'source'")) ({ error } = await queue.insert(row));
    if (error) {
      console.error('[Suggest Error]:', error.message);
      return reply({ error: 'Your suggestion could not be saved. Try again in a few minutes.' }, 502);
    }
    return reply({}, 201);
  } catch (err) {
    console.error('[Suggest Error]:', err);
    return reply({ error: 'Your suggestion could not be saved. Try again in a few minutes.' }, 500);
  }
}
