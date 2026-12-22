import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { adminError, requireAdmin } from '../../../../../lib/adminAuth';
import { PINS_TAG } from '../../../../../lib/cachedPins';
import { isSamePin } from '../../../../../lib/pinData';
import { getHaversineDistanceKm } from '../../../../../lib/routing';
import { getSupabaseAdmin } from '../../../../../lib/supabaseAdmin';
import type { AdminApiResponse, PendingPin, PendingPinEdits } from '../../../../../lib/types';

/** Everything else in the queue, such as its id and score, stays behind. */
const LIVE_COLUMNS: (keyof PendingPin)[] = [
  'title', 'artist', 'category', 'lat', 'lng', 'google_place_id', 'site_status', 'business_status',
  'lyric_quote', 'song_title', 'release_year', 'scene_tags', 'search_query', 'image_url', 'audio_preview_url',
  'city', 'country', 'neighborhood', 'street_address', 'place_image_url', 'place_image_attribution',
  'visitor_status', 'visitor_tip', 'lyric_excerpt', 'granularity',
];
const TEXT_LIMITS = { lyric_quote: 5000, visitor_tip: 1000 };
/** A little more than 250 m of latitude, to narrow the search before measuring. */
const NEARBY_DEGREES = 0.003;

type QueuedPin = { [K in keyof PendingPin]?: PendingPin[K] | null };
type Context = RouteContext<'/api/admin/pending-pins/[id]'>;

/** Returns the checked edits, or a message for the reviewer. */
function readEdits(text: string): PendingPinEdits | string {
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    return 'The edits could not be read. Reload the page and try again.';
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return 'The edits could not be read.';

  const { lat, lng, ...texts } = body as Record<string, unknown>;
  const edits: PendingPinEdits = {};
  if (lat !== undefined || lng !== undefined) {
    if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
      return 'Coordinates must be a latitude from -90 to 90 and a longitude from -180 to 180.';
    }
    Object.assign(edits, { lat, lng });
  }
  for (const key of ['lyric_quote', 'visitor_tip'] as const) {
    const value = texts[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' || TEXT_LIMITS[key] < value.length) {
      return `${key === 'visitor_tip' ? 'The visitor tip' : 'The story'} must be text of at most ${TEXT_LIMITS[key]} characters.`;
    }
    edits[key] = value.trim();
  }
  return edits;
}

/** Approve: copy the queued row to `pins` with any corrections, then remove it from the queue. */
export async function POST(req: Request, ctx: Context) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return adminError('Invalid pin id.', 400);
  const edits = readEdits(await req.text());
  if (typeof edits === 'string') return adminError(edits, 400);

  try {
    const db = getSupabaseAdmin();
    // Every column, because the ones from migration 002 may not exist yet.
    const pending = await db.from('pending_pins').select('*').eq('id', id).maybeSingle();
    if (pending.error) return adminError(`Could not read the pin: ${pending.error.message}`, 502);
    if (!pending.data) return adminError('This pin is no longer in the queue. Refresh the list.', 404);

    const queued = pending.data as QueuedPin;
    if (edits.visitor_tip && !('visitor_tip' in queued)) {
      return adminError('Visitor tips need migration 002. Run it in the Supabase SQL Editor, then approve again.', 409);
    }
    const pin: QueuedPin = Object.fromEntries(
      LIVE_COLUMNS.filter((column) => column in queued).map((column) => [column, queued[column]])
    );
    for (const [key, value] of Object.entries(edits)) {
      if (key in queued) Object.assign(pin, { [key]: value === '' ? null : value });
    }
    const { title, artist, lat, lng } = pin;
    if (!title || !artist || !lat || !lng) {
      return adminError('This pin needs a title, artist and coordinates before approval.', 422);
    }

    const near = await db
      .from('pins')
      .select('title, artist, lat, lng')
      .gte('lat', lat - NEARBY_DEGREES)
      .lte('lat', lat + NEARBY_DEGREES);
    if (near.error) return adminError(`Could not check live pins: ${near.error.message}`, 502);
    const twin = (near.data as { title: string | null; artist: string | null; lat: number; lng: number }[]).find(
      (live) => isSamePin({ ...live, title: live.title ?? '', artist: live.artist ?? '' }, { title, artist, lat, lng })
    );

    // The very same spot means a retry after a failed queue cleanup, which must not publish twice.
    const alreadyLive = twin?.lat === lat && twin.lng === lng;
    if (twin && !alreadyLive) {
      const metres = Math.round(getHaversineDistanceKm(twin.lat, twin.lng, lat, lng) * 1000);
      return adminError(`“${title}” by ${artist} is already on the map, ${metres} m from here. Reject this copy.`, 409);
    }
    if (!alreadyLive) {
      const inserted = await db.from('pins').insert(pin);
      if (inserted.error) return adminError(`Approve failed: ${inserted.error.message}`, 502);
      revalidateTag(PINS_TAG, { expire: 0 });
    }

    const removed = await db.from('pending_pins').delete().eq('id', id);
    if (removed.error) {
      return adminError(
        `The pin is live, but is still in the queue: ${removed.error.message}. Approve it again to clear it.`,
        502
      );
    }
    return NextResponse.json<AdminApiResponse>({ alreadyLive });
  } catch (err) {
    console.error('[Admin Approve Error]:', err);
    return adminError(err instanceof Error ? err.message : 'Approve failed.', 500);
  }
}

/** Reject: delete the queued row. */
export async function DELETE(_req: Request, ctx: Context) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return adminError('Invalid pin id.', 400);

  try {
    const removed = await getSupabaseAdmin().from('pending_pins').delete().eq('id', id).select('id');
    if (removed.error) return adminError(`Reject failed: ${removed.error.message}`, 502);
    if (removed.data.length === 0) {
      return adminError('This pin is no longer in the queue. Refresh the list.', 404);
    }
    return NextResponse.json<AdminApiResponse>({});
  } catch (err) {
    console.error('[Admin Reject Error]:', err);
    return adminError(err instanceof Error ? err.message : 'Reject failed.', 500);
  }
}
