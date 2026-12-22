import { notify, notifyError } from './notice';
import { createStore } from './store';

const TRIP_KEY = 'versemap_trip';

/** Pin ids in walking order. Saved in this browser only, no account needed. */
export const tripStore = createStore<string[]>([]);

export function loadTrip() {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(TRIP_KEY) ?? '[]');
    if (Array.isArray(saved)) tripStore.set(saved.filter((id) => typeof id === 'string'));
  } catch {
    // Blocked or unreadable storage starts an empty trip. setTrip reports it if saving fails too.
  }
}

/** Keeps two open tabs on the same trip. */
export function watchTrip(): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === TRIP_KEY) loadTrip();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export function setTrip(ids: string[]) {
  tripStore.set(ids);
  try {
    window.localStorage.setItem(TRIP_KEY, JSON.stringify(ids));
  } catch {
    notifyError('Your browser is blocking storage, so this trip will be lost when you close the tab.');
  }
}

export function toggleTripStop(id: string) {
  const ids = tripStore.get();
  setTrip(ids.includes(id) ? ids.filter((saved) => saved !== id) : [...ids, id]);
}

export function addTripStops(ids: string[]) {
  const before = tripStore.get();
  const added = ids.filter((id) => !before.includes(id));
  setTrip([...before, ...added]);
  notify(
    added.length === 0
      ? 'Those stops are already in My Trip.'
      : `Added ${added.length} ${added.length === 1 ? 'stop' : 'stops'} to My Trip.`,
    added.length === 0 ? undefined : { label: 'Undo', run: () => setTrip(before) }
  );
}

/** Opens the same stops, in the same order, on any device. */
export function buildTripLink(ids: string[]): string {
  return `${window.location.origin}/my-trip?stops=${ids.join()}`;
}

/** The pin ids in a shared link, once each. Anything that is not an id is dropped. */
export function readTripLink(stops: string | null): string[] {
  return [...new Set((stops ?? '').split(','))].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
}

export function clearTrip() {
  const before = tripStore.get();
  setTrip([]);
  notify('My Trip is empty.', { label: 'Undo', run: () => setTrip(before) });
}
