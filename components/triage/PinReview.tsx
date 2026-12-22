'use client';

import { useLayoutEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { describeVisitorStatus } from '../../lib/pinData';
import type { PendingPin } from '../../lib/types';
import { discardDraft, editDraft } from './queue';
import { LOCKED_FIELDS, getDraft, isCommunity, isCorrection, readCoordinates, splitStory } from './triage';
import type { Draft, TextField } from './triage';
import { FIELD } from './ui';

const TriageMap = dynamic(() => import('./TriageMap'), { ssr: false });

const SHORT_FIELDS: { field: TextField; label: string; isWide?: boolean }[] = [
  { field: 'title', label: 'Title', isWide: true },
  { field: 'street_address', label: 'Street address', isWide: true },
  { field: 'neighborhood', label: 'Neighborhood' },
  { field: 'city', label: 'City' },
  { field: 'place_image_url', label: 'Photo address', isWide: true },
];

interface PinReviewProps {
  pin: PendingPin;
  draft: Draft | undefined;
  failure: string | undefined;
  isEditing: boolean;
  onToggleEdit: () => void;
  onDecide: (kind: 'approve' | 'reject') => void;
}

/** Everything about the current pin, with its map, its picture and the editor. */
export default function PinReview({ pin, draft, failure, isEditing, onToggleEdit, onDecide }: PinReviewProps) {
  // A page you leave is hidden, not removed, and its map does not survive that. See LazyMap.
  const [isShown, setIsShown] = useState(false);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only an effect can tell that the page is shown again
    setIsShown(true);
    return () => setIsShown(false);
  }, []);

  const values = draft ?? getDraft(pin);
  const place = readCoordinates(values.coordinates);
  const isReport = isCorrection(pin);
  const { sourceUrl } = splitStory(pin);
  const livePath = isReport && /^\/place\/[0-9a-f-]{36}$/i.test(pin.search_query) ? pin.search_query : null;
  const address = [values.street_address, values.neighborhood, values.city, pin.country].filter(Boolean).join(', ');
  const mapsQuery = place ? `${place.lat},${place.lng}` : [values.title, address].filter(Boolean).join(', ');
  const facts: [label: string, value: React.ReactNode][] = isReport
    ? [
        ['Sent by', 'A visitor'],
        ['Landmark', livePath && <OutsideLink href={livePath}>Open its page</OutsideLink>],
      ]
    : [
        ['Kind', pin.category.replace(/_/g, ' ').toLowerCase()],
        ['Visiting', describeVisitorStatus(pin)],
        ['Address', address],
        ['Precision', pin.granularity?.replace(/_/g, ' ').toLowerCase()],
        ['Found with', isCommunity(pin) ? 'a visitor’s suggestion' : pin.search_query],
        ['Source', sourceUrl && <OutsideLink href={sourceUrl}>{sourceUrl}</OutsideLink>],
      ];
  const edit = (field: keyof Draft) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    editDraft(pin, { [field]: event.target.value });

  return (
    <article aria-label={pin.title} className="overflow-hidden rounded-[28px] shadow-float">
      {!isReport && (
        <div className="grid grid-cols-1 bg-mist sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="h-[260px] md:h-[340px]">
            {isShown && (
              <TriageMap
                pinId={pin.id}
                title={values.title}
                place={place}
                onPlace={({ lat, lng }) => editDraft(pin, { coordinates: `${lat}, ${lng}` })}
              />
            )}
          </div>
          <Photo
            key={values.place_image_url || pin.image_url}
            url={values.place_image_url || null}
            coverUrl={pin.image_url}
            credit={values.place_image_url === (pin.place_image_url ?? '') ? pin.place_image_attribution : null}
            title={values.title}
          />
        </div>
      )}

      <div className="p-5 md:p-7">
        <div className="flex items-start justify-between gap-5">
          <div className="min-w-0">
            <h2 className="title text-[26px] leading-[1.15] [overflow-wrap:anywhere] md:text-[30px]">{values.title}</h2>
            <p className="mt-1.5 leading-6 text-muted">
              {[pin.artist, pin.song_title, pin.release_year].filter(Boolean).join(', ')}
            </p>
          </div>
          <p className="flex-none rounded-full bg-mist px-4 py-2 leading-5 font-semibold text-plaque">
            {pin.confidence_score}
            <span className="font-medium text-muted"> of 10</span>
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {!isReport && (
            <button type="button" aria-keyshortcuts="A" onClick={() => onDecide('approve')} className="btn btn-solid min-w-32">
              Approve
            </button>
          )}
          <button type="button" aria-keyshortcuts="R" onClick={() => onDecide('reject')} className="btn btn-line text-alert">
            {isReport ? 'Clear report' : 'Reject'}
          </button>
          {!isReport && (
            <button type="button" aria-keyshortcuts="E" aria-expanded={isEditing} onClick={onToggleEdit} className="btn btn-line">
              {isEditing ? 'Close editor' : 'Edit'}
            </button>
          )}
          {draft && (
            <button
              type="button"
              onClick={() => discardDraft(pin)}
              className="min-h-11 px-2 font-semibold text-plaque underline underline-offset-4"
            >
              Discard changes
            </button>
          )}
        </div>
        {failure && (
          <p role="alert" className="mt-4 leading-6 font-medium text-alert">
            {failure}
          </p>
        )}

        <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1 text-[15px] leading-6">
          {facts.map(
            ([label, value]) =>
              value && (
                <div key={label} className="contents">
                  <dt className="text-muted">{label}</dt>
                  <dd className="[overflow-wrap:anywhere] first-letter:uppercase">{value}</dd>
                </div>
              )
          )}
        </dl>

        {!isReport && (
          <div className="mt-5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4">
              <label htmlFor="triage-coordinates" className="font-semibold">
                Coordinates
              </label>
              <OutsideLink href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`}>
                {place ? 'Check in Google Maps' : 'Search in Google Maps'}
              </OutsideLink>
            </div>
            <input
              id="triage-coordinates"
              value={values.coordinates}
              onChange={edit('coordinates')}
              aria-invalid={!place}
              aria-describedby="triage-coordinates-help"
              autoComplete="off"
              className={`${FIELD} tabular-nums`}
            />
            <p id="triage-coordinates-help" className={`mt-1.5 text-[15px] leading-6 ${place ? 'text-muted' : 'text-alert'}`}>
              {place
                ? 'Drag the marker, or paste latitude and longitude here.'
                : 'No position yet. Click the map, or paste latitude and longitude, such as 51.5320, -0.1774.'}
            </p>
          </div>
        )}

        {isEditing && !isReport ? (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {SHORT_FIELDS.map(({ field, label, isWide }) => (
              <div key={field} className={isWide ? 'sm:col-span-2' : ''}>
                <label htmlFor={`triage-${field}`} className="mb-2 block font-semibold">
                  {label}
                </label>
                <input
                  id={`triage-${field}`}
                  value={values[field]}
                  maxLength={field === 'place_image_url' ? 1000 : 200}
                  disabled={LOCKED_FIELDS.includes(field)}
                  autoComplete="off"
                  onChange={edit(field)}
                  className={FIELD}
                />
              </div>
            ))}
            {0 < LOCKED_FIELDS.length && (
              <p className="text-[15px] leading-6 text-muted sm:col-span-2">
                The grey fields are read-only until the approve route accepts them.
              </p>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="triage-visitor_tip" className="mb-2 block font-semibold">
                Visitor tip
              </label>
              <textarea
                id="triage-visitor_tip"
                value={values.visitor_tip}
                maxLength={1000}
                rows={2}
                onChange={edit('visitor_tip')}
                className={`${FIELD} field-sizing-content`}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="triage-lyric_quote" className="mb-2 block font-semibold">
                Story
              </label>
              <textarea
                id="triage-lyric_quote"
                value={values.lyric_quote}
                maxLength={5000}
                rows={6}
                onChange={edit('lyric_quote')}
                className={`${FIELD} field-sizing-content`}
              />
            </div>
          </div>
        ) : (
          <div className="mt-6 border-t border-line pt-5">
            <h3 className="font-semibold">{isReport ? 'What the visitor wrote' : 'Story'}</h3>
            <p className="title mt-2 text-lg leading-7 [overflow-wrap:anywhere] whitespace-pre-line">
              {values.lyric_quote || 'No story yet.'}
            </p>
            {values.visitor_tip && (
              <p className="mt-4 leading-6 text-muted">
                <span className="font-semibold text-ink">Visitor tip: </span>
                {values.visitor_tip}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function OutsideLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center font-semibold text-plaque underline underline-offset-4"
    >
      {children}
    </a>
  );
}

interface PhotoProps {
  url: string | null;
  coverUrl: string | null;
  credit: string | null;
  title: string;
}

function Photo({ url, coverUrl, credit, title }: PhotoProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const src = url ?? coverUrl;
  return (
    <figure className="relative h-[220px] sm:h-auto">
      {src && !hasFailed ? (
        // eslint-disable-next-line @next/next/no-img-element -- candidate pictures come from any host
        <img src={src} alt={`Picture for ${title}`} onError={() => setHasFailed(true)} className="absolute inset-0 size-full object-cover" />
      ) : (
        <p className="grid size-full place-items-center p-6 text-center leading-6 text-muted">
          {src ? 'This picture did not load.' : 'No picture. Visitors will see a blue plaque.'}
        </p>
      )}
      {src && (
        <figcaption className="absolute inset-x-0 bottom-0 bg-white/92 px-4 py-2 text-sm leading-5 [overflow-wrap:anywhere]">
          {url ? `Photo: ${credit ?? 'no credit stored'}` : 'Album cover. No photo of the place yet.'}
        </figcaption>
      )}
    </figure>
  );
}
