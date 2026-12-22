'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { PendingPin } from '../../lib/types';
import ConfirmDialog from './ConfirmDialog';
import PinReview from './PinReview';
import SignIn from './SignIn';
import { decide, loadQueue, queueStore, signOut, undo } from './queue';
import { NO_FILTERS, REASONS, countBy, filterQueue, getCity, getDraft, readEdits } from './triage';
import type { QueueFilters } from './triage';
import { CHIP, FIELD } from './ui';

const SHORTCUTS: [key: string, action: string][] = [
  ['A', 'approve'], ['R', 'reject'], ['J', 'next'], ['K', 'previous'], ['E', 'edit'], ['U', 'undo'],
];

export default function TriageStudio() {
  const { auth, isLoading, error, pins, decided, unsaved, drafts, failures } = queueStore.use((state) => state);
  const [filters, setFilters] = useState<QueueFilters>(NO_FILTERS);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const [bulk, setBulk] = useState<'approve' | 'reject' | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const review = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadQueue();
  }, []);

  const failedIds = Object.keys(failures);
  const waiting = pins.filter((pin) => !decided.includes(pin.id));
  const shown = filterQueue(waiting, filters, failedIds);
  const index = Math.max(0, shown.findIndex((pin) => pin.id === currentId));
  const current: PendingPin | undefined = shown[index];
  // Only what you can see is acted on, so a filter never hides part of a bulk decision.
  const picked = shown.filter((pin) => checked.includes(pin.id));
  const approvable = picked.filter((pin) => typeof readEdits(pin, drafts[pin.id] ?? getDraft(pin)) !== 'string');

  // Each count is what you would see after choosing that option, with the other filters kept.
  const cities = countBy(filterQueue(waiting, { ...filters, city: '' }, failedIds), getCity);
  const artists = countBy(filterQueue(waiting, { ...filters, artist: '' }, failedIds), (pin) => pin.artist);
  const reasonPool = filterQueue(waiting, { ...filters, reason: '' });
  const reasons = [
    { id: '', label: 'All', count: reasonPool.length },
    ...REASONS.map(({ id, label, test }) => ({ id, label, count: reasonPool.filter(test).length })),
    ...(failedIds.length || filters.reason === 'failed'
      ? [{ id: 'failed', label: 'Not saved', count: reasonPool.filter((pin) => failedIds.includes(String(pin.id))).length }]
      : []),
  ];

  function goTo(pin: PendingPin | undefined) {
    if (!pin) return;
    setCurrentId(pin.id);
    list.current?.querySelector(`[data-pin="${pin.id}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  function decideCurrent(kind: 'approve' | 'reject') {
    if (!current) return;
    decide(kind, [current]);
    // Still in the queue when it could not be approved, so stay and show why.
    if (queueStore.get().decided.includes(current.id)) goTo(shown[index + 1] ?? shown[index - 1]);
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (document.querySelector('dialog[open]')) return;
    if (target.closest('input:not([type=checkbox]), textarea, select, [contenteditable]')) {
      if (event.key === 'Escape') target.blur();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'j') goTo(shown[index + 1]);
    else if (key === 'k') goTo(shown[index - 1]);
    // A key held down must not decide on one pin after another.
    else if (event.repeat) return;
    else if (key === 'a') decideCurrent('approve');
    else if (key === 'r') decideCurrent('reject');
    else if (key === 'e') setIsEditing((isOpen) => !isOpen);
    else if (key === 'u') goTo(undo() ?? undefined);
    else return;
    event.preventDefault();
  });

  const isIn = auth === 'in';
  useEffect(() => {
    if (!isIn) return;
    const listener = (event: KeyboardEvent) => handleKey(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, [isIn]);

  if (!isIn) return <SignIn />;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h1 className="title text-[34px] leading-[1.05] md:text-[48px]">Review queue</h1>
          <p role="status" className="mt-2 text-lg leading-7 text-muted">
            {waiting.length === 1 ? '1 landmark is' : `${waiting.length} landmarks are`} waiting.
            {0 < unsaved && ` Saving ${unsaved} ${unsaved === 1 ? 'decision' : 'decisions'}, keep this tab open.`}
          </p>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={loadQueue} disabled={isLoading} className="btn btn-line disabled:opacity-60">
            {isLoading ? 'Loading' : 'Refresh'}
          </button>
          <button type="button" onClick={signOut} className="btn btn-line">
            Log out
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <input
          type="search"
          aria-label="Search the queue"
          aria-keyshortcuts="/"
          placeholder="Search titles, places and stories"
          value={filters.query}
          onChange={(event) => setFilters({ ...filters, query: event.target.value })}
          className={`${FIELD} rounded-full placeholder:text-muted sm:col-span-2 lg:col-span-1`}
        />
        <Picker label="City" all="All cities" value={filters.city} options={cities} onPick={(city) => setFilters({ ...filters, city })} />
        <Picker label="Artist" all="All artists" value={filters.artist} options={artists} onPick={(artist) => setFilters({ ...filters, artist })} />
      </div>
      <div role="group" aria-label="Why it needs a look" className="mt-3 flex flex-wrap gap-2">
        {reasons.map(({ id, label, count }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === filters.reason}
            onClick={() => setFilters({ ...filters, reason: id })}
            className={CHIP}
          >
            {label} <span className="tabular-nums opacity-80">{count}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 hidden flex-wrap gap-x-5 gap-y-1 text-[15px] text-muted md:flex">
        {SHORTCUTS.map(([key, action]) => (
          <span key={key}>
            <kbd className="mr-1.5 rounded-md border border-line px-1.5 py-0.5 font-sans font-semibold text-ink">{key}</kbd>
            {action}
          </span>
        ))}
      </p>

      {error && (
        <p role="alert" className="mt-5 rounded-2xl bg-mist px-5 py-4 font-semibold text-alert">
          {error}
        </p>
      )}

      {!current ? (
        <div className="mt-6 rounded-[24px] bg-mist p-7 text-lg">
          {isLoading ? (
            <p>Loading the queue</p>
          ) : waiting.length === 0 ? (
            <p>The queue is empty. Run the pipeline to collect more candidates.</p>
          ) : (
            <>
              <p>Nothing in the queue matches these filters.</p>
              <button type="button" onClick={() => setFilters(NO_FILTERS)} className="btn btn-line mt-4">
                Clear filters
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
          <div ref={review} className="min-w-0 scroll-mt-[calc(var(--header)+12px)] lg:order-2">
            <div className="mb-3 flex items-center justify-between gap-3 lg:hidden">
              <button type="button" disabled={index === 0} onClick={() => goTo(shown[index - 1])} className="btn btn-line disabled:opacity-60">
                Previous
              </button>
              <p className="text-muted tabular-nums">
                {index + 1} of {shown.length}
              </p>
              <button type="button" disabled={index === shown.length - 1} onClick={() => goTo(shown[index + 1])} className="btn btn-line disabled:opacity-60">
                Next
              </button>
            </div>
            <PinReview
              pin={current}
              draft={drafts[current.id]}
              failure={failures[current.id]}
              isEditing={isEditing}
              onToggleEdit={() => setIsEditing(!isEditing)}
              onDecide={decideCurrent}
            />
          </div>

          <div className="overflow-hidden rounded-[24px] border border-line lg:sticky lg:top-[calc(var(--header)+16px)]">
            <div className="border-b border-line bg-mist px-4 py-2">
              <label className="flex min-h-11 items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={picked.length === shown.length}
                  ref={(box) => {
                    if (box) box.indeterminate = 0 < picked.length && picked.length < shown.length;
                  }}
                  onChange={(event) => setChecked(event.target.checked ? shown.map((pin) => pin.id) : [])}
                  className="size-5 accent-plaque"
                />
                {picked.length ? `${picked.length} selected` : `Select all ${shown.length}`}
              </label>
              {0 < picked.length && (
                <div className="flex flex-wrap gap-2 pt-1 pb-2">
                  <button type="button" onClick={() => setBulk('approve')} disabled={approvable.length === 0} className="btn btn-solid px-4">
                    Approve selected
                  </button>
                  <button type="button" onClick={() => setBulk('reject')} className="btn btn-line px-4 text-alert">
                    Reject selected
                  </button>
                </div>
              )}
            </div>
            <ul ref={list} aria-label="Queue" className="relative max-h-[70dvh] overflow-y-auto lg:max-h-[calc(100dvh-var(--header)-150px)]">
              {shown.map((pin) => (
                <li
                  key={pin.id}
                  data-pin={pin.id}
                  className={`flex items-stretch border-b border-line/60 last:border-0 ${pin === current ? 'bg-mist' : ''}`}
                >
                  <label className="grid w-12 flex-none place-items-center">
                    <span className="sr-only">Select {pin.title}</span>
                    <input
                      type="checkbox"
                      checked={checked.includes(pin.id)}
                      onChange={(event) =>
                        setChecked(event.target.checked ? [...checked, pin.id] : checked.filter((id) => id !== pin.id))
                      }
                      className="size-5 accent-plaque"
                    />
                  </label>
                  <button
                    type="button"
                    aria-current={pin === current ? 'true' : undefined}
                    onClick={() => {
                      setCurrentId(pin.id);
                      // On a phone the landmark is above the list.
                      if (review.current && review.current.getBoundingClientRect().top < 0) review.current.scrollIntoView();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 pl-2 text-left -outline-offset-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-semibold ${pin === current ? 'text-plaque' : ''}`}>{pin.title}</span>
                      <span className="block truncate text-[15px] leading-6 text-muted">
                        {pin.artist}, {getCity(pin)}
                      </span>
                      {(failures[pin.id] || drafts[pin.id]) && (
                        <span className={`block text-sm font-medium ${failures[pin.id] ? 'text-alert' : 'text-plaque'}`}>
                          {failures[pin.id] ? 'Not saved' : 'Edited'}
                        </span>
                      )}
                    </span>
                    <span className="flex-none font-semibold text-muted tabular-nums">
                      <span className="sr-only">Score </span>
                      {pin.confidence_score}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {bulk && (
        <ConfirmDialog
          title={
            bulk === 'approve'
              ? `Approve ${countPins(approvable.length)}?`
              : `Reject ${countPins(picked.length)}?`
          }
          body={
            bulk === 'reject'
              ? 'They will be deleted from the queue. You can undo this for 5 seconds, not after.'
              : `They will go live on the map. You can undo this for 5 seconds, not after.${
                  approvable.length < picked.length
                    ? ` ${countPins(picked.length - approvable.length)} of the ${picked.length} selected cannot be approved yet and will stay in the queue.`
                    : ''
                }`
          }
          action={bulk === 'approve' ? `Approve ${approvable.length}` : `Reject ${picked.length}`}
          onConfirm={() => {
            decide(bulk, picked);
            setChecked([]);
          }}
          onClose={() => setBulk(null)}
        />
      )}
    </>
  );
}

function countPins(count: number): string {
  return count === 1 ? '1 landmark' : `${count} landmarks`;
}

interface PickerProps {
  label: string;
  all: string;
  value: string;
  options: [name: string, count: number][];
  onPick: (value: string) => void;
}

function Picker({ label, all, value, options, onPick }: PickerProps) {
  const isListed = value === '' || options.some(([name]) => name === value);
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onPick(event.target.value)}
      className={`select min-h-[50px] w-full min-w-0 rounded-full ${value ? 'border-plaque font-semibold' : 'border-line'}`}
    >
      <option value="">{all}</option>
      {!isListed && <option value={value}>{value} (0)</option>}
      {options.map(([name, count]) => (
        <option key={name} value={name}>
          {name} ({count})
        </option>
      ))}
    </select>
  );
}
