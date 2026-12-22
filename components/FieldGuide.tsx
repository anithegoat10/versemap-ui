'use client';

import { useLayoutEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { toSlug } from '../lib/discover';
import { buildGpx } from '../lib/gpx';
import type { GuideStop } from '../lib/gpx';
import { notifyError } from '../lib/notice';
import { describeSong, excerpt, getAddress } from '../lib/pinData';
import { fetchPinDetails } from '../lib/pins';
import { encodeQr } from '../lib/qr';
import {
  LINK_STOPS,
  PHONE_LINK_STOPS,
  buildGoogleMapsDirectionsUrl,
  formatKm,
  getHaversineDistanceKm,
  splitForGoogleMaps,
} from '../lib/routing';
import { SITE_URL } from '../lib/siteUrl';
import type { NormalizedPin, PinDetails, TravelMode } from '../lib/types';
import { useMediaQuery } from '../lib/useMediaQuery';

interface FieldGuideProps {
  name: string;
  /** Printed under the name. */
  intro?: string;
  stops: NormalizedPin[];
  mode: TravelMode;
  /** Why each stop was picked, or how to get there, by pin id. */
  reasons?: Record<string, string>;
  /** Where this trail lives on the site. Without it, a link that carries the stops. */
  path?: string;
}

/** Three ways to take the stops along: Google Maps, a GPX file, or paper. */
export default function FieldGuide({ name, intro, stops, mode, reasons, path }: FieldGuideProps) {
  const isPhone = useMediaQuery('(pointer: coarse)');
  const [details, setDetails] = useState<Record<string, PinDetails>>({});
  const [busy, setBusy] = useState<'gpx' | 'print' | null>(null);
  const parts = splitForGoogleMaps(stops, isPhone ? PHONE_LINK_STOPS : LINK_STOPS);
  const guideStops: GuideStop[] = stops.map((stop) => details[stop.id] ?? stop);

  /** Lists leave the stories out, so they are read when asked for. Without them the guide is thinner, not useless. */
  async function readDetails(): Promise<Record<string, PinDetails>> {
    if (stops.every((stop) => details[stop.id])) return details;
    try {
      const read = await fetchPinDetails(stops.map((stop) => stop.id));
      return Object.fromEntries(read.map((pin) => [pin.id, pin]));
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'The stories could not load.';
      notifyError(`${reason} Names, songs and addresses are included. Try again for the stories.`);
      return details;
    }
  }

  async function downloadGpx() {
    setBusy('gpx');
    const read = await readDetails();
    setDetails(read);
    const gpx = buildGpx(name, stops.map((stop) => read[stop.id] ?? stop), SITE_URL);
    const url = URL.createObjectURL(new Blob([gpx], { type: 'application/gpx+xml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${toSlug(name) || 'trail'}.gpx`;
    link.click();
    // Some browsers read the file only after the click has been handled.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setBusy(null);
  }

  async function print() {
    setBusy('print');
    const read = await readDetails();
    // The page must hold the stories before the browser takes its picture of it.
    flushSync(() => {
      setDetails(read);
      setBusy(null);
    });
    await document.fonts.ready;
    window.print();
  }

  return (
    <>
      <section aria-labelledby="offline-title" className="mt-6 rounded-[24px] bg-mist p-5 md:p-6">
        <h2 id="offline-title" className="title text-[24px] leading-tight">
          Take this trail offline
        </h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {parts.map((part, index) => (
            <a
              key={part[0].id}
              href={buildGoogleMapsDirectionsUrl(part, mode)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-line"
            >
              {parts.length === 1 ? 'Open in Google Maps' : `Google Maps, part ${index + 1}`}
            </a>
          ))}
          <button type="button" disabled={busy !== null} onClick={downloadGpx} className="btn btn-line disabled:opacity-60">
            {busy === 'gpx' ? 'Making the file' : 'Download GPX file'}
          </button>
          <button type="button" disabled={busy !== null} onClick={print} className="btn btn-line disabled:opacity-60">
            {busy === 'print' ? 'Reading the stories' : 'Print pocket guide'}
          </button>
        </div>
        <p className="mt-3 text-[15px] leading-6 text-muted">
          {1 < parts.length && `Google Maps takes ${isPhone ? PHONE_LINK_STOPS : LINK_STOPS} stops at a time, so each part starts where the last one ends. `}
          The GPX file opens in Garmin, AllTrails, OsmAnd and many watch apps.
        </p>
      </section>
      <PrintedGuide name={name} intro={intro} stops={guideStops} reasons={reasons} path={path} />
    </>
  );
}

const PRINTED_STORY = 420;

/** Hidden on screen. On paper it replaces the page: see the print rules in globals.css. */
function PrintedGuide({ name, intro, stops, reasons, path }: Omit<FieldGuideProps, 'mode' | 'stops'> & { stops: GuideStop[] }) {
  // Pages you left stay in the document, so only the one on screen may take over the paper.
  useLayoutEffect(() => {
    document.documentElement.dataset.fieldGuide = '';
    return () => {
      delete document.documentElement.dataset.fieldGuide;
    };
  }, []);

  const link = `${SITE_URL}${path ?? `/my-trip?stops=${stops.map((stop) => stop.id).join()}`}`;
  return (
    <article className="field-guide">
      <header className="guide-head">
        <div>
          <h1>{name}</h1>
          {intro && <p className="guide-intro">{intro}</p>}
          <p>
            A VerseMap field guide, {stops.length} {stops.length === 1 ? 'stop' : 'stops'}
          </p>
        </div>
        <QrCode text={link} caption={path ? link.replace(/^https?:\/\//, '') : null} />
      </header>
      <ol>
        {stops.map((stop, index) => {
          const previous = stops[index - 1];
          const address = getAddress(stop).join(', ');
          return (
            <li key={stop.id}>
              <span className="guide-number">{index + 1}</span>
              <div>
                <h2>{stop.name}</h2>
                {address && <p className="guide-address">{address}</p>}
                {previous && <p>{describeStep(getHaversineDistanceKm(previous.lat, previous.lng, stop.lat, stop.lng), index)}</p>}
                {stop.isApproximate && <p>We know the neighbourhood, not the exact door.</p>}
                {reasons?.[stop.id] && <p>{reasons[stop.id]}</p>}
                {stop.story && <p className="guide-story">{excerpt(stop.story, PRINTED_STORY)}</p>}
              </div>
              <aside>
                <h3>Play here</h3>
                <p>{describeSong(stop)}</p>
                {stop.verseTimestamp && <p>Listen for the verse at {stop.verseTimestamp}</p>}
                {stop.lyricExcerpt && <blockquote>{stop.lyricExcerpt}</blockquote>}
                {(stop.visitorTip || stop.visitorStatus) && (
                  <>
                    <h3>Before you go</h3>
                    {stop.visitorStatus && <p>{stop.visitorStatus}</p>}
                    {stop.visitorTip && <p>{stop.visitorTip}</p>}
                  </>
                )}
              </aside>
            </li>
          );
        })}
      </ol>
      <footer>Check opening hours before you travel, and respect private homes.</footer>
    </article>
  );
}

/** Straight lines, because Mapbox's terms do not allow its street distances to be kept. */
function describeStep(km: number, from: number): string {
  return km < 0.05 ? `Next door to stop ${from}` : `${formatKm(km)} from stop ${from} in a straight line`;
}

/** Four squares of white are part of the code: scanners need them. */
const QUIET = 4;

function QrCode({ text, caption }: { text: string; caption: string | null }) {
  const cells = useMemo(() => encodeQr(text), [text]);
  if (!cells) return null;
  const size = cells.length + QUIET * 2;
  // Runs of dark squares become one bar, so that no hairlines show between them.
  const bars = cells.flatMap((row, y) =>
    [...row.map(Number).join('').matchAll(/1+/g)].map((run) => `M${run.index + QUIET} ${y + QUIET}h${run[0].length}v1h-${run[0].length}z`)
  );
  return (
    <figure>
      <svg
        role="img"
        aria-label="QR code that opens this trail on VerseMap"
        viewBox={`0 0 ${size} ${size}`}
        shapeRendering="crispEdges"
        // A long trip needs a finer code, which has to be larger to stay readable.
        style={{ width: `${Math.max(34, size * 0.5)}mm` }}
      >
        <path fill="#fff" d={`M0 0h${size}v${size}H0z`} />
        <path fill="#17202e" d={bars.join('')} />
      </svg>
      <figcaption>
        Scan to hear the songs
        {caption && <span>{caption}</span>}
      </figcaption>
    </figure>
  );
}
