// The review queue and the decisions on their way to the database. Outside React, so that a decision
// is still saved when you open another page during its five seconds.
import { noticeStore, notify, notifyError } from '../../lib/notice';
import { createStore } from '../../lib/store';
import type { AdminApiResponse, PendingPin, PendingPinEdits } from '../../lib/types';
import { getDraft, readEdits } from './triage';
import type { Draft } from './triage';

export const UNDO_MS = 5000;

interface AdminResult extends AdminApiResponse {
  status: number;
}

interface Decision {
  pin: PendingPin;
  /** Null rejects the pin. */
  edits: PendingPinEdits | null;
}

interface QueueState {
  auth: 'checking' | 'out' | 'in';
  isLoading: boolean;
  error: string | null;
  pins: PendingPin[];
  /** Pins with a decision that is waiting, being saved or saved. */
  decided: number[];
  /** How many decisions have not reached the database yet. */
  unsaved: number;
  drafts: Record<string, Draft>;
  /** Why the last decision on a pin could not be saved. */
  failures: Record<string, string>;
}

export const queueStore = createStore<QueueState>({
  auth: 'checking',
  isLoading: true,
  error: null,
  pins: [],
  decided: [],
  unsaved: 0,
  drafts: {},
  failures: {},
});

function update(change: Partial<QueueState>) {
  queueStore.set({ ...queueStore.get(), ...change });
}

function omit<T>(record: Record<string, T>, ids: number[]): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([id]) => !ids.includes(Number(id))));
}

async function callAdmin(path: string, init?: RequestInit): Promise<AdminResult> {
  try {
    const res = await fetch(`/api/admin/${path}`, init);
    const body: AdminApiResponse = await res.json().catch(() => ({}));
    if (res.ok) return { ...body, status: res.status };
    return { status: res.status, error: `${body.error ?? 'Request failed.'} (HTTP ${res.status})` };
  } catch {
    return { status: 0, error: 'Could not reach the server. Check your connection and try again.' };
  }
}

export async function loadQueue() {
  update({ isLoading: true, error: null });
  const result = await callAdmin('pending-pins');
  if (result.status === 401) update({ auth: 'out', pins: [], isLoading: false });
  else if (result.error) {
    const { auth } = queueStore.get();
    update({ auth: auth === 'checking' ? 'out' : auth, error: result.error, isLoading: false });
  } else update({ auth: 'in', pins: result.pins ?? [], isLoading: false });
}

/** Returns true once signed in. */
export async function signIn(password: string): Promise<boolean> {
  update({ error: null });
  const result = await callAdmin('session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (result.error) {
    update({ error: result.error });
    return false;
  }
  await loadQueue();
  return queueStore.get().auth === 'in';
}

export async function signOut() {
  saveHeld();
  await saving;
  const result = await callAdmin('session', { method: 'DELETE' });
  if (result.error) update({ error: result.error });
  else update({ auth: 'out', pins: [], drafts: {}, failures: {}, error: null });
}

export function editDraft(pin: PendingPin, change: Partial<Draft>) {
  const { drafts, failures } = queueStore.get();
  update({
    drafts: { ...drafts, [pin.id]: { ...(drafts[pin.id] ?? getDraft(pin)), ...change } },
    failures: omit(failures, [pin.id]),
  });
}

export function discardDraft(pin: PendingPin) {
  update({ drafts: omit(queueStore.get().drafts, [pin.id]) });
}

interface Held {
  decisions: Decision[];
  timer: ReturnType<typeof setTimeout>;
}

let held: Held[] = [];
/** One request at a time: two copies of a place approved together would both pass the duplicate check. */
let saving: Promise<void> = Promise.resolve();

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault();
}

function setUnsaved(unsaved: number) {
  update({ unsaved });
  if (0 < unsaved) window.addEventListener('beforeunload', warnBeforeLeaving);
  else window.removeEventListener('beforeunload', warnBeforeLeaving);
}

/** Takes the pins out of the queue now and saves the decision after five seconds, unless it is undone. */
export function decide(kind: 'approve' | 'reject', pins: PendingPin[]) {
  const { decided, drafts, failures, unsaved } = queueStore.get();
  const decisions: Decision[] = [];
  const blocked: Record<string, string> = {};
  for (const pin of pins) {
    if (decided.includes(pin.id)) continue;
    const edits = kind === 'reject' ? null : readEdits(pin, drafts[pin.id] ?? getDraft(pin));
    if (typeof edits === 'string') blocked[pin.id] = edits;
    else decisions.push({ pin, edits });
  }
  const ids = decisions.map(({ pin }) => pin.id);
  update({ decided: [...decided, ...ids], failures: { ...omit(failures, ids), ...blocked } });
  if (decisions.length === 0) return;
  setUnsaved(unsaved + decisions.length);

  const what = decisions.length === 1 ? `“${decisions[0].pin.title}”` : `${decisions.length} landmarks`;
  notify(`${what} will ${kind === 'approve' ? 'go live' : 'be rejected'} in 5 seconds.`, { label: 'Undo', run: undo });
  const notice = noticeStore.get();
  const entry: Held = {
    decisions,
    timer: setTimeout(() => {
      if (noticeStore.get() === notice) noticeStore.set(null);
      release(entry);
    }, UNDO_MS),
  };
  held.push(entry);
}

/** Takes back the last decision that has not been sent. Returns its first pin. */
export function undo(): PendingPin | null {
  const last = held.pop();
  if (!last) {
    notify('Nothing to undo. A decision can be taken back for 5 seconds.');
    return null;
  }
  clearTimeout(last.timer);
  const ids = last.decisions.map(({ pin }) => pin.id);
  const { decided, unsaved } = queueStore.get();
  update({ decided: decided.filter((id) => !ids.includes(id)) });
  setUnsaved(unsaved - ids.length);
  notify(ids.length === 1 ? `“${last.decisions[0].pin.title}” is back in the queue.` : `${ids.length} landmarks are back in the queue.`);
  return last.decisions[0].pin;
}

function release(entry: Held) {
  clearTimeout(entry.timer);
  held = held.filter((other) => other !== entry);
  saving = saving.then(() => save(entry.decisions));
}

/** Sends everything that is still waiting. */
export function saveHeld() {
  held.forEach(release);
}

async function save(decisions: Decision[]) {
  let failed = 0;
  let lastError = '';
  for (const { pin, edits } of decisions) {
    const result: AdminResult =
      queueStore.get().auth === 'out'
        ? { status: 401, error: 'Your session ended before this was saved. Sign in and decide again.' }
        : await callAdmin(
            `pending-pins/${pin.id}`,
            edits
              ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edits) }
              : { method: 'DELETE' }
          );
    const { decided, drafts, failures, unsaved } = queueStore.get();
    if (result.error) {
      failed += 1;
      lastError = result.error;
      update({
        decided: decided.filter((id) => id !== pin.id),
        failures: { ...failures, [pin.id]: result.error },
        ...(result.status === 401 ? { auth: 'out' as const } : {}),
      });
    } else {
      update({ drafts: omit(drafts, [pin.id]) });
      if (result.alreadyLive) notify(`“${pin.title}” was already on the map, so it was only cleared from the queue.`);
    }
    setUnsaved(unsaved - 1);
  }
  if (failed === 1) notifyError(`One decision was not saved. ${lastError}`);
  else if (failed) notifyError(`${failed} decisions were not saved. They are back in the queue, under “Not saved”.`);
}
