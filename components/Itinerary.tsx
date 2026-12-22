'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { describeSong } from '../lib/pinData';
import {
  FAR_KM,
  STOP_DWELL_MINUTES,
  buildGoogleMapsDirectionsUrl,
  buildStraightLegs,
  describeLeg,
  formatDurationMinutes,
  formatKm,
} from '../lib/routing';
import { connectSpotify, exportPlaylist, spotifyStore } from '../lib/spotify';
import type { NormalizedPin, SpotifyExportApiResponse, TravelMode } from '../lib/types';
import { useStreetRoute } from '../lib/useStreetRoute';
import { CloseIcon, DownIcon, UpIcon } from './icons';
import LazyMap from './LazyMap';
import { StatusLine } from './PinCard';
import PinPicture from './PinPicture';
import PlayButton from './PlayButton';
import SaveButton from './SaveButton';
import WalkMode from './WalkMode';

const WALKABLE_LEG_KM = 4;
/** Google Maps takes a start, nine stops and an end in one link. */
const MAPS_LIMIT = 11;

interface ItineraryProps {
  /** Also names the Spotify playlist. */
  name: string;
  stops: NormalizedPin[];
  initialMode?: TravelMode;
  /** Why each stop was picked, or how to get there, by pin id. */
  reasons?: Record<string, string>;
  /** Present when the visitor may change the list. */
  onChange?: (stops: NormalizedPin[]) => void;
  /** More buttons for the row above the stops. */
  children?: React.ReactNode;
}

export default function Itinerary({ name, stops, initialMode, reasons, onChange, children }: ItineraryProps) {
  const isWalkable = useMemo(
    () => buildStraightLegs(stops, 'WALKING').every((leg) => leg.km <= WALKABLE_LEG_KM),
    [stops]
  );
  const [pickedMode, setPickedMode] = useState(initialMode);
  const mode = pickedMode ?? (isWalkable ? 'WALKING' : 'DRIVING');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [walkIndex, setWalkIndex] = useState<number | null>(null);

  const { legs, status, problem } = useStreetRoute(stops, mode);
  const totalKm = legs.reduce((sum, leg) => sum + leg.km, 0);
  const travelMinutes = legs.reduce((sum, leg) => sum + leg.minutes, 0);
  const isSpread = legs.some((leg) => FAR_KM < leg.km);

  function move(index: number, by: 1 | -1) {
    const next = [...stops];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange?.(next);
  }

  return (
    <div className="grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <p className="text-lg leading-7">
          {stops.length} {stops.length === 1 ? 'stop' : 'stops'}
          {1 < stops.length &&
            (isSpread
              ? ', spread over more than one area'
              : `, ${formatKm(totalKm)} and ${formatDurationMinutes(travelMinutes)} ${mode === 'WALKING' ? 'on foot' : 'by car'}, about ${formatDurationMinutes(travelMinutes + stops.length * STOP_DWELL_MINUTES)} with ${STOP_DWELL_MINUTES} minutes at each`)}
        </p>
        {1 < stops.length && (
          <p role="status" className="mt-1 text-[15px] leading-6 text-muted">
            {status === 'loading' && 'Finding the streets between the stops'}
            {status === 'street' && 'Distances and times follow the streets.'}
            {status === 'straight' && `${problem} The line and distances are straight, so the real way is longer.`}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => setWalkIndex(0)} className="btn btn-solid">
            Start the trail
          </button>
          <ExportButton name={name} stops={stops} />
          {children}
        </div>

        {1 < stops.length && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <fieldset className="flex rounded-full bg-mist p-1">
              <legend className="sr-only">How you will travel</legend>
              {(['WALKING', 'DRIVING'] as const).map((option) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-center rounded-full px-5 font-medium has-checked:bg-white has-checked:font-semibold has-checked:text-plaque has-focus-visible:outline-[3px] has-focus-visible:outline-plaque has-focus-visible:outline-solid"
                >
                  <input
                    type="radio"
                    name={`mode-${name}`}
                    checked={mode === option}
                    onChange={() => setPickedMode(option)}
                    className="sr-only"
                  />
                  {option === 'WALKING' ? 'Walking' : 'Driving'}
                </label>
              ))}
            </fieldset>
            <MapsLinks stops={stops} mode={mode} />
          </div>
        )}

        <ol className="mt-8">
          {stops.map((stop, index) => (
            <li key={stop.id} onMouseEnter={() => setActiveId(stop.id)} onMouseLeave={() => setActiveId(null)}>
              {0 < index && (
                <p className="ml-[15px] border-l-2 border-plaque py-4 pl-8 text-[15px] leading-6 text-muted">
                  {describeLeg(legs[index - 1], mode)}
                </p>
              )}
              <div
                className={`relative flex gap-4 ${index < stops.length - 1 ? 'before:absolute before:top-8 before:bottom-0 before:left-[15px] before:w-0.5 before:bg-plaque' : ''}`}
              >
                <span className="grid size-8 flex-none place-items-center rounded-full bg-plaque text-[15px] font-semibold text-white">
                  {index + 1}
                </span>
                <div className="grid min-w-0 flex-1 grid-cols-[88px_minmax(0,1fr)] content-start gap-x-4 gap-y-3 sm:grid-cols-[148px_minmax(0,1fr)] sm:grid-rows-[auto_1fr] sm:gap-x-5">
                  <PinPicture
                    pin={stop}
                    sizes="148px"
                    className="aspect-square w-full self-start rounded-2xl sm:row-span-2"
                  />
                  <div className="min-w-0">
                    <h3 className="title text-[22px] leading-[1.2] md:text-[25px]">
                      <Link href={`/place/${stop.id}`} className="hover:text-plaque">
                        {stop.name}
                      </Link>
                    </h3>
                    <p className="mt-1 leading-6 text-muted">{describeSong(stop)}</p>
                    <StatusLine pin={stop} />
                    {reasons?.[stop.id] && <p className="text-[15px] leading-6">{reasons[stop.id]}</p>}
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:col-start-2">
                    <PlayButton pin={stop} />
                    {!onChange && <SaveButton pin={stop} />}
                    {onChange && (
                      <>
                        <RoundButton
                          label={`Move ${stop.name} earlier`}
                          isDisabled={index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <UpIcon />
                        </RoundButton>
                        <RoundButton
                          label={`Move ${stop.name} later`}
                          isDisabled={index === stops.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <DownIcon />
                        </RoundButton>
                        <RoundButton
                          label={`Remove ${stop.name}`}
                          onClick={() => onChange(stops.filter((other) => other !== stop))}
                        >
                          <CloseIcon />
                        </RoundButton>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="h-[380px] overflow-hidden rounded-[28px] bg-mist lg:sticky lg:top-[calc(var(--header)+24px)] lg:h-[calc(100dvh-var(--header)-48px)] lg:max-h-[760px]">
        <LazyMap
          label={`Route map with ${stops.length} stops`}
          pins={stops}
          legs={status === 'loading' ? [] : legs}
          isStraight={status === 'straight'}
          isEmbedded
          activeId={activeId}
          onHover={setActiveId}
          onSelect={(id) => setWalkIndex(id ? stops.findIndex((stop) => stop.id === id) : null)}
        />
      </div>

      {walkIndex !== null && stops[walkIndex] && (
        <WalkMode
          name={name}
          stops={stops}
          legs={legs}
          isStraight={status !== 'street'}
          mode={mode}
          index={walkIndex}
          onIndex={setWalkIndex}
          onClose={() => setWalkIndex(null)}
        />
      )}
    </div>
  );
}

function RoundButton(props: { label: string; isDisabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      disabled={props.isDisabled}
      onClick={props.onClick}
      className="grid size-11 place-items-center rounded-full bg-mist hover:text-plaque disabled:opacity-40"
    >
      {props.children}
    </button>
  );
}

/** Long routes become several links that each start where the last one ended. */
function MapsLinks({ stops, mode }: { stops: NormalizedPin[]; mode: TravelMode }) {
  const parts: NormalizedPin[][] = [];
  for (let start = 0; start < stops.length - 1; start += MAPS_LIMIT - 1) {
    parts.push(stops.slice(start, start + MAPS_LIMIT));
  }
  return parts.map((part, index) => (
    <a
      key={part[0].id}
      href={buildGoogleMapsDirectionsUrl(part, mode)}
      target="_blank"
      rel="noreferrer"
      className="flex min-h-11 items-center font-semibold text-plaque underline underline-offset-4"
    >
      {parts.length === 1 ? 'Open the route in Google Maps' : `Google Maps, part ${index + 1}`}
    </a>
  ));
}

function ExportButton({ name, stops }: { name: string; stops: NormalizedPin[] }) {
  const isReady = spotifyStore.use((state) => state.isConnected && !state.needsReconnect);
  const [isBusy, setIsBusy] = useState(false);
  const [exported, setExported] = useState<{ ids: string; result: SpotifyExportApiResponse } | null>(null);
  const ids = stops.map((stop) => stop.id).join();
  // A result belongs to the stops it was made from.
  const result = exported?.ids === ids ? exported.result : null;

  async function run() {
    setIsBusy(true);
    setExported({ ids, result: await exportPlaylist(stops, name) });
    setIsBusy(false);
  }

  if (result?.playlistUrl) {
    return (
      <>
        <a href={result.playlistUrl} target="_blank" rel="noreferrer" className="btn btn-line text-plaque">
          Open the playlist
        </a>
        <p role="status" className="basis-full text-[15px] leading-6 text-muted">
          Added {result.matchedCount} of {result.totalRequested} songs to “{result.playlistName}” on Spotify.
        </p>
      </>
    );
  }
  return (
    <>
      <button type="button" disabled={isBusy} onClick={isReady ? run : connectSpotify} className="btn btn-line disabled:opacity-60">
        {isBusy ? 'Making the playlist' : isReady ? 'Export to Spotify' : 'Connect Spotify to export'}
      </button>
      {result?.error && (
        <p role="alert" className="basis-full text-[15px] leading-6 text-alert">
          {result.error}
        </p>
      )}
    </>
  );
}
