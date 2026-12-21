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
    lyric_quote: row.lyric_quote ?? 'No lore description provided.',
    song_title: row.song_title ?? '',
    release_year: row.release_year || null,
    scene_tags: row.scene_tags ?? [],
    search_query: row.search_query ?? '',
    image_url: row.image_url || null,
    audio_preview_url: row.audio_preview_url || null,
    confidence_score: row.confidence_score ?? 5,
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
