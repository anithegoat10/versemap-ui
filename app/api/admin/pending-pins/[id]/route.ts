import { NextResponse } from 'next/server';
import { adminError, requireAdmin } from '../../../../../lib/adminAuth';
import { getSupabaseAdmin } from '../../../../../lib/supabaseAdmin';
import type { AdminApiResponse } from '../../../../../lib/types';

const LIVE_COLUMNS =
  'title, artist, category, lat, lng, google_place_id, site_status, business_status, lyric_quote, song_title, release_year, scene_tags, search_query, image_url, audio_preview_url';

type Context = RouteContext<'/api/admin/pending-pins/[id]'>;

/** Approve: copy the queued row to `pins`, then remove it from the queue. */
export async function POST(_req: Request, ctx: Context) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return adminError('Invalid pin id.', 400);

  try {
    const db = getSupabaseAdmin();
    const pending = await db.from('pending_pins').select(LIVE_COLUMNS).eq('id', id).maybeSingle();
    if (pending.error) return adminError(`Could not read the pin: ${pending.error.message}`, 502);
    const pin = pending.data;
    if (!pin) return adminError('This pin is no longer in the queue. Refresh the list.', 404);
    if (!pin.title || !pin.artist || !pin.lat || !pin.lng) {
      return adminError('This pin needs a title, artist and coordinates before approval.', 422);
    }

    // A retry after a failed queue cleanup must not publish the pin twice.
    const live = await db
      .from('pins')
      .select('id')
      .match({ title: pin.title, artist: pin.artist, lat: pin.lat, lng: pin.lng })
      .limit(1);
    if (live.error) return adminError(`Could not check live pins: ${live.error.message}`, 502);

    const alreadyLive = 0 < live.data.length;
    if (!alreadyLive) {
      const inserted = await db.from('pins').insert(pin);
      if (inserted.error) return adminError(`Approve failed: ${inserted.error.message}`, 502);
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
