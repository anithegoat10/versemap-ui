import { supabase } from '../utils/supabase';
import { addPinRow, normalizeDatabaseRow } from './pinData';
import type { NormalizedPin, PinDetails, PinRow } from './types';

const PAGE_SIZE = 1000;

/** Everything a list, card or map shows or searches, without the long texts. */
const LIST_COLUMNS =
  'id,title,artist,artist_name,song_title,song_or_album,category,lat,lng,google_place_id,' +
  'site_status,business_status,visitor_status,release_year,scene_tags,search_query,image_url,place_image_url,' +
  'audio_preview_url,preview_seek_seconds,city,country,neighborhood,street_address,granularity';

/** The columns a story can come from, best first. See normalizeDatabaseRow. */
const STORY_COLUMNS = ['lore', 'lyric_quote', 'quote_or_context'];

function explain(what: string, message: string, status: number): Error {
  return new Error(
    status === 0
      ? 'Could not reach the landmark database. Check your connection.'
      : `Could not load ${what}: ${message} (HTTP ${status}).`
  );
}

/** Every landmark. Supabase returns at most 1,000 rows a request, so this reads page by page. */
export async function fetchPins(): Promise<NormalizedPin[]> {
  let pins: NormalizedPin[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error, status } = await supabase
      .from('pins')
      .select(LIST_COLUMNS)
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw explain('landmarks', error.message, status);
    pins = (data as unknown as PinRow[]).reduce(addPinRow, pins);
    if (data.length < PAGE_SIZE) return pins;
  }
}

/** One landmark by id, including any that the main list leaves out as a duplicate. */
export async function fetchPin(id: string): Promise<PinRow | null> {
  const { data, error, status } = await supabase.from('pins').select('*').eq('id', id).maybeSingle();
  if (error) throw explain('this landmark', error.message, status);
  return data as PinRow | null;
}

/** The same landmarks with their stories, tips and lyrics. */
export async function fetchPinDetails(ids: string[]): Promise<PinDetails[]> {
  const { data, error, status } = await supabase.from('pins').select('*').in('id', ids);
  if (error) throw explain('the stories', error.message, status);
  return (data as PinRow[]).map(normalizeDatabaseRow);
}

/** Ids of the landmarks whose story contains this word. Without a word, of all that have a story. */
export async function fetchStoryIds(word = ''): Promise<string[]> {
  const ids: string[] = [];
  // Escaped once for LIKE and once more for the quotes of the API's filter syntax.
  const pattern = `%${word.replace(/[\\%_]/g, '\\$&')}%`.replace(/[\\"]/g, '\\$&');
  const filter = STORY_COLUMNS.map((column) => (word ? `${column}.ilike."${pattern}"` : `${column}.neq.""`)).join();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error, status } = await supabase
      .from('pins')
      .select('id')
      .or(filter)
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw explain('the stories', error.message, status);
    ids.push(...data.map((row) => String(row.id)));
    if (data.length < PAGE_SIZE) return ids;
  }
}
