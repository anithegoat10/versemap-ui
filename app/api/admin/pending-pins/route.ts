import { NextResponse } from 'next/server';
import { adminError, requireAdmin } from '../../../../lib/adminAuth';
import { getSupabaseAdmin } from '../../../../lib/supabaseAdmin';
import type { AdminApiResponse, PendingPin } from '../../../../lib/types';

type PendingPinRow = { [K in keyof PendingPin]: PendingPin[K] | null } & { id: number };

function normalizePendingRow(row: PendingPinRow): PendingPin {
  return {
    id: row.id,
    title: (row.title ?? 'Untitled Candidate').trim(),
    artist: (row.artist ?? 'Unknown Artist').trim(),
    category: (row.category ?? 'LYRIC_MENTION').trim(),
    lat: Number(row.lat ?? 0),
    lng: Number(row.lng ?? 0),
    google_place_id: row.google_place_id ?? '',
    site_status: row.site_status ?? 'INTACT_PUBLIC',
    business_status: row.business_status ?? 'OPERATIONAL',
    lyric_quote: row.lyric_quote ?? '',
    song_title: row.song_title ?? '',
    release_year: row.release_year || null,
    scene_tags: row.scene_tags ?? [],
    search_query: row.search_query ?? '',
    image_url: row.image_url || null,
    audio_preview_url: row.audio_preview_url || null,
    confidence_score: row.confidence_score ?? 5,
    // Missing from the row until migration 002 has been run.
    city: row.city ?? null,
    country: row.country ?? null,
    neighborhood: row.neighborhood ?? null,
    street_address: row.street_address ?? null,
    place_image_url: row.place_image_url || null,
    place_image_attribution: row.place_image_attribution ?? null,
    visitor_status: row.visitor_status ?? null,
    visitor_tip: row.visitor_tip ?? null,
    lyric_excerpt: row.lyric_excerpt ?? null,
    granularity: row.granularity ?? null,
  };
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { data, error } = await getSupabaseAdmin()
      .from('pending_pins')
      .select('*')
      .order('confidence_score', { ascending: false });
    if (error) return adminError(`Could not load the queue: ${error.message}`, 502);

    const pins = (data as PendingPinRow[]).map(normalizePendingRow);
    return NextResponse.json<AdminApiResponse>({ pins });
  } catch (err) {
    console.error('[Admin Queue Error]:', err);
    return adminError(err instanceof Error ? err.message : 'Could not load the queue.', 500);
  }
}
