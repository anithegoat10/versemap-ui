'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { describeVisitorStatus } from '../lib/pinData';
import type { AdminApiResponse, PendingPin, PendingPinEdits } from '../lib/types';

interface AdminResult extends AdminApiResponse {
  status: number;
}

const FILTERS = [
  { id: 'all', label: 'All', min: 0, max: 10 },
  { id: 'check', label: 'Needs a check, 5 to 7', min: 5, max: 7 },
  { id: 'high', label: 'High confidence, 8 to 10', min: 8, max: 10 },
];

const FIELD = 'w-full rounded-2xl border border-line bg-white px-4 py-3 text-base leading-6';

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

export default function AdminQueue() {
  const [auth, setAuth] = useState<'checking' | 'out' | 'in'>('checking');
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [pins, setPins] = useState<PendingPin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [filterId, setFilterId] = useState('all');

  // Returns true on success. A 401 always leads back to the sign-in form.
  function accept(result: AdminResult): boolean {
    if (result.status === 401) {
      setAuth('out');
      setPins([]);
      return false;
    }
    if (result.error) {
      setError(result.error);
      setAuth((current) => (current === 'checking' ? 'out' : current));
      return false;
    }
    setAuth('in');
    return true;
  }

  async function loadQueue() {
    const result = await callAdmin('pending-pins');
    if (accept(result)) setPins(result.pins ?? []);
    setIsLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set after the request
    loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  function refresh() {
    setIsLoading(true);
    setError(null);
    setMessage(null);
    loadQueue();
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setIsSigningIn(true);
    setError(null);
    const result = await callAdmin('session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (result.error) {
      setError(result.error);
    } else {
      setPassword('');
      await loadQueue();
    }
    setIsSigningIn(false);
  }

  async function signOut() {
    const result = await callAdmin('session', { method: 'DELETE' });
    if (result.error) {
      setError(result.error);
      return;
    }
    setPins([]);
    setMessage(null);
    setError(null);
    setAuth('out');
  }

  /** Approves with the given corrections, or rejects when there are none to give. Returns an error to show on the pin. */
  async function review(pin: PendingPin, edits: PendingPinEdits | null): Promise<string | null> {
    setMessage(null);
    const result = await callAdmin(
      `pending-pins/${pin.id}`,
      edits
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edits) }
        : { method: 'DELETE' }
    );
    if (result.status === 401) {
      accept(result);
      setError('Your session has ended. Sign in again to continue.');
      return null;
    }
    if (result.error) return result.error;
    setPins((current) => current.filter((item) => item.id !== pin.id));
    setMessage(
      !edits
        ? `Rejected “${pin.title}” and removed it from the queue.`
        : result.alreadyLive
          ? `“${pin.title}” was already on the map, so it was only cleared from the queue.`
          : `“${pin.title}” is now live on the map.`
    );
    return null;
  }

  if (auth !== 'in') {
    return (
      <div className="mx-auto max-w-[400px] py-8 md:py-16">
        <h1 className="title text-[42px] leading-[1.05] md:text-[52px]">Review queue</h1>
        {auth === 'checking' ? (
          <p role="status" className="mt-5 text-lg text-muted">
            Checking your session
          </p>
        ) : (
          <form onSubmit={signIn} className="mt-7">
            <label htmlFor="admin-password" className="mb-2 block font-semibold">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={FIELD}
            />
            {error && (
              <p role="alert" className="mt-3 leading-6 text-alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={isSigningIn} className="btn btn-solid mt-5 w-full">
              {isSigningIn ? 'Signing in' : 'Sign in'}
            </button>
          </form>
        )}
      </div>
    );
  }

  const filter = FILTERS.find((item) => item.id === filterId) ?? FILTERS[0];
  const shown = pins.filter((pin) => filter.min <= pin.confidence_score && pin.confidence_score <= filter.max);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h1 className="title text-[42px] leading-[1.05] md:text-[60px]">Review queue</h1>
          <p className="mt-4 max-w-[56ch] text-lg leading-7 text-muted">
            {pins.length === 1 ? '1 landmark is' : `${pins.length} landmarks are`} waiting. Correct the pin, tip or
            story here, then approve. Approved landmarks go live at once.
          </p>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={refresh} disabled={isLoading} className="btn btn-line disabled:opacity-60">
            {isLoading ? 'Loading' : 'Refresh'}
          </button>
          <button type="button" onClick={signOut} className="btn btn-line">
            Log out
          </button>
        </div>
      </div>

      <div role="group" aria-label="Confidence score" className="mt-7 flex flex-wrap gap-2.5">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === filterId}
            onClick={() => setFilterId(item.id)}
            className="min-h-11 rounded-full border border-line px-4.5 font-medium hover:bg-mist aria-pressed:border-plaque aria-pressed:bg-plaque aria-pressed:font-semibold aria-pressed:text-white"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {message && <p className="mt-6 rounded-2xl bg-mist px-5 py-4 font-semibold text-plaque">{message}</p>}
        {error && (
          <p role="alert" className="mt-6 rounded-2xl bg-mist px-5 py-4 font-semibold text-alert">
            {error}
          </p>
        )}
      </div>

      {shown.length === 0 && !isLoading && (
        <div className="mt-8 rounded-[24px] bg-mist p-7">
          <p className="text-lg">
            {pins.length === 0
              ? 'The queue is empty. Run the pipeline to collect more candidates.'
              : 'Nothing in the queue has a score in this range.'}
          </p>
        </div>
      )}

      <ul className="mt-8 flex flex-col gap-8">
        {shown.map((pin) => (
          <QueueItem key={pin.id} pin={pin} onReview={review} />
        ))}
      </ul>
    </>
  );
}

/** Reads "51.5320, -0.1774", the form Google Maps copies. */
function readCoordinates(text: string): { lat: number; lng: number } | null {
  const match = text.trim().match(/^\(?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\)?$/);
  if (!match) return null;
  const [lat, lng] = [Number(match[1]), Number(match[2])];
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && lat !== 0 && lng !== 0 ? { lat, lng } : null;
}

interface QueueItemProps {
  pin: PendingPin;
  onReview: (pin: PendingPin, edits: PendingPinEdits | null) => Promise<string | null>;
}

function QueueItem({ pin, onReview }: QueueItemProps) {
  const [coordinates, setCoordinates] = useState(`${pin.lat}, ${pin.lng}`);
  const [tip, setTip] = useState(pin.visitor_tip ?? '');
  const [story, setStory] = useState(pin.lyric_quote);
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const place = readCoordinates(coordinates);
  const mapsUrl = place && `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
  const facts: [label: string, value: string | null][] = [
    ['Kind', pin.category.replace(/_/g, ' ').toLowerCase()],
    ['Visiting', describeVisitorStatus(pin)],
    ['Address', [pin.street_address, pin.neighborhood, pin.city, pin.country].filter(Boolean).join(', ') || null],
    ['Precision', pin.granularity && pin.granularity.replace(/_/g, ' ').toLowerCase()],
    ['Found with', pin.search_query || null],
  ];

  async function run(kind: 'approve' | 'reject') {
    if (kind === 'approve' && !place) {
      setError('Enter the coordinates as latitude, longitude. For example 51.5320, -0.1774.');
      return;
    }
    setBusy(kind);
    setError(null);
    // Only what changed is sent, so an untouched field keeps its stored value.
    const edits: PendingPinEdits = {
      ...(place && (place.lat !== pin.lat || place.lng !== pin.lng) ? place : {}),
      ...(tip.trim() !== (pin.visitor_tip ?? '').trim() ? { visitor_tip: tip } : {}),
      ...(story.trim() !== pin.lyric_quote.trim() ? { lyric_quote: story } : {}),
    };
    setError(await onReview(pin, kind === 'approve' ? edits : null));
    setBusy(null);
  }

  return (
    <li>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          run('approve');
        }}
        className="grid grid-cols-1 overflow-hidden rounded-[28px] shadow-float lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
      >
        <div className="grid grid-cols-2 bg-mist lg:grid-cols-1 lg:grid-rows-2">
          <MapPreview place={place} title={pin.title} />
          <PhotoPreview pin={pin} />
        </div>

        <div className="p-5 md:p-8">
          <div className="flex items-start justify-between gap-5">
            <div>
              <h2 className="title text-[26px] leading-[1.15] md:text-[30px]">{pin.title}</h2>
              <p className="mt-1.5 leading-6 text-muted">
                {[pin.artist, pin.song_title, pin.release_year].filter(Boolean).join(', ')}
              </p>
            </div>
            <p className="flex-none rounded-full bg-mist px-4 py-2 leading-5 font-semibold text-plaque">
              {pin.confidence_score}
              <span className="font-medium text-muted"> of 10</span>
            </p>
          </div>

          <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1 text-[15px] leading-6">
            {facts.map(
              ([label, value]) =>
                value && (
                  <div key={label} className="contents">
                    <dt className="text-muted">{label}</dt>
                    <dd className="break-words first-letter:uppercase">{value}</dd>
                  </div>
                )
            )}
          </dl>

          <div className="mt-6 flex flex-col gap-5">
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4">
                <label htmlFor={`place-${pin.id}`} className="font-semibold">
                  Coordinates
                </label>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-11 items-center font-semibold text-plaque underline underline-offset-4"
                  >
                    Check in Google Maps
                  </a>
                )}
              </div>
              <input
                id={`place-${pin.id}`}
                value={coordinates}
                onChange={(event) => setCoordinates(event.target.value)}
                aria-invalid={!place}
                aria-describedby={`place-help-${pin.id}`}
                autoComplete="off"
                className={`${FIELD} tabular-nums aria-invalid:border-alert`}
              />
              <p id={`place-help-${pin.id}`} className={`mt-1.5 text-[15px] leading-6 ${place ? 'text-muted' : 'text-alert'}`}>
                {place ? 'Latitude, longitude. The map follows as you type.' : 'Use latitude, longitude. For example 51.5320, -0.1774.'}
              </p>
            </div>
            <div>
              <label htmlFor={`tip-${pin.id}`} className="mb-2 block font-semibold">
                Visitor tip
              </label>
              <textarea
                id={`tip-${pin.id}`}
                value={tip}
                maxLength={1000}
                rows={2}
                placeholder="What helps someone who goes there?"
                onChange={(event) => setTip(event.target.value)}
                className={`${FIELD} field-sizing-content placeholder:text-muted`}
              />
            </div>
            <div>
              <label htmlFor={`story-${pin.id}`} className="mb-2 block font-semibold">
                Story
              </label>
              <textarea
                id={`story-${pin.id}`}
                value={story}
                maxLength={5000}
                rows={4}
                onChange={(event) => setStory(event.target.value)}
                className={`${FIELD} field-sizing-content`}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-5 leading-6 font-medium text-alert">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" disabled={busy !== null} className="btn btn-solid min-w-40">
              {busy === 'approve' ? 'Approving' : 'Approve'}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => run('reject')}
              className="btn btn-line min-w-32 text-alert disabled:opacity-60"
            >
              {busy === 'reject' ? 'Rejecting' : 'Reject'}
            </button>
          </div>
        </div>
      </form>
    </li>
  );
}

function MapPreview({ place, title }: { place: { lat: number; lng: number } | null; title: string }) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const src =
    place &&
    token &&
    `https://api.mapbox.com/styles/v1/mapbox/light-v11/static/pin-l+174a9c(${place.lng},${place.lat})/${place.lng},${place.lat},15/640x480@2x?access_token=${token}`;
  return (
    <div className="relative min-h-[200px] lg:min-h-[260px]">
      <Preview
        key={src}
        src={src || null}
        alt={`Map with the pin for ${title}`}
        missing={token ? 'The map needs valid coordinates.' : 'NEXT_PUBLIC_MAPBOX_TOKEN is not set.'}
      />
    </div>
  );
}

function PhotoPreview({ pin }: { pin: PendingPin }) {
  const src = pin.place_image_url ?? pin.image_url;
  return (
    <figure className="relative min-h-[200px] lg:min-h-[260px]">
      <Preview src={src} alt={`Picture for ${pin.title}`} missing="No picture. Visitors will see a blue plaque." />
      {src && (
        <figcaption className="absolute inset-x-0 bottom-0 bg-white/92 px-4 py-2 text-sm leading-5">
          {pin.place_image_url
            ? `Photo: ${pin.place_image_attribution ?? 'no credit stored'}`
            : 'Album cover. No photo of the place yet.'}
        </figcaption>
      )}
    </figure>
  );
}

function Preview({ src, alt, missing }: { src: string | null; alt: string; missing: string }) {
  const [hasFailed, setHasFailed] = useState(false);
  if (!src || hasFailed) {
    return (
      <p className="grid size-full min-h-[200px] place-items-center p-6 text-center leading-6 text-muted">
        {src ? 'This picture did not load.' : missing}
      </p>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- candidate pictures come from any host
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setHasFailed(true)}
      className="size-full absolute inset-0 object-cover"
    />
  );
}
