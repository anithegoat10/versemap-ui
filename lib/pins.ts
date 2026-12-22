import { supabase } from '../utils/supabase';
import { addPinRow } from './pinData';
import type { NormalizedPin, PinRow } from './types';

const PAGE_SIZE = 1000;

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
      .select('*')
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw explain('landmarks', error.message, status);
    pins = (data as PinRow[]).reduce(addPinRow, pins);
    if (data.length < PAGE_SIZE) return pins;
  }
}

/** One landmark by id, including any that the main list leaves out as a duplicate. */
export async function fetchPin(id: string): Promise<PinRow | null> {
  const { data, error, status } = await supabase.from('pins').select('*').eq('id', id).maybeSingle();
  if (error) throw explain('this landmark', error.message, status);
  return data as PinRow | null;
}
