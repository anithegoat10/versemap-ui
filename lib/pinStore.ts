import { supabase } from '../utils/supabase';
import { addPinRow } from './pinData';
import { fetchPins } from './pins';
import { createStore } from './store';
import type { NormalizedPin, PinRow } from './types';

interface PinsState {
  pins: NormalizedPin[];
  status: 'loading' | 'ready' | 'error';
  error: string | null;
}

export const pinStore = createStore<PinsState>({ pins: [], status: 'loading', error: null });

let arrivals: PinRow[] = [];

export async function loadPins() {
  if (pinStore.get().status === 'error') pinStore.set({ pins: [], status: 'loading', error: null });
  try {
    const pins = await fetchPins();
    // Rows that arrived over Realtime during the request may not be in its answer.
    pinStore.set({ pins: arrivals.reduce(addPinRow, pins), status: 'ready', error: null });
  } catch (error) {
    if (pinStore.get().status === 'ready') return;
    pinStore.set({
      pins: [],
      status: 'error',
      error: error instanceof Error ? error.message : 'Could not load landmarks.',
    });
  }
}

/** Shows newly approved landmarks without a reload. */
export function watchPins(): () => void {
  let hasConnected = false;
  const channel = supabase
    .channel('custom-all-channel')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pins' }, (payload) => {
      const row = payload.new as PinRow;
      arrivals = [...arrivals, row];
      const state = pinStore.get();
      if (state.status === 'ready') pinStore.set({ ...state, pins: addPinRow(state.pins, row) });
    })
    .subscribe((status, error) => {
      if (status === 'SUBSCRIBED') {
        // Inserts are not replayed after a dropped connection, so read the list again.
        if (hasConnected) loadPins();
        hasConnected = true;
      } else if (error) {
        console.warn('[Realtime]', status, error.message);
      }
    });
  return () => void supabase.removeChannel(channel);
}
