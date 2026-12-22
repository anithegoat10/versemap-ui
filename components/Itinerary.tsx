'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { audioStore, stopAudio, toggleAudio } from '../lib/audio';
import { describeSong } from '../lib/pinData';
import {
  STOP_DWELL_MINUTES,
  buildGoogleMapsDirectionsUrl,
  estimateLegTravelMinutes,
  formatDurationMinutes,
  getHaversineDistanceKm,
} from '../lib/routing';
import { connectSpotify, exportPlaylist, spotifyStore } from '../lib/spotify';
import type { NormalizedPin, SpotifyExportApiResponse, TravelMode } from '../lib/types';
import AudioBar from './AudioBar';
import { CloseIcon, DownIcon, UpIcon } from './icons';
import LazyMap from './LazyMap';
import { StatusLine } from './PinCard';
import PinPicture from './PinPicture';
import PlayButton from './PlayButton';
import SaveButton from './SaveButton';

/** Beyond this, two stops belong to different days or cities, so a walking time would be nonsense. */
const FAR_KM = 60;
const WALKABLE_LEG_KM = 4;
/** Google Maps takes a start, nine stops and an end in one link. */
const MAPS_LIMIT = 11;

interface ItineraryProps {
  /** Also names the Spotify playlist. */
  name: string;
  stops: NormalizedPin[];
  initialMode?: TravelMode;
  /** Why each stop was picked, by pin id. */
  reasons?: Record<string, string>;
  /** Present when the visitor may change the list. */
  onChange?: (stops: NormalizedPin[]) => void;
  /** More buttons for the row above the stops. */
  children?: React.ReactNode;
}

export default function Itinerary({ name, stops, initialMode, reasons, onChange, children }: ItineraryProps) {
  const legs = stops
    .slice(1)
    .map((stop, index) => getHaversineDistanceKm(stops[index].lat, stops[index].lng, stop.lat, stop.lng));
  const isWalkable = legs.every((km) => km <= WALKABLE_LEG_KM);
  const [pickedMode, setPickedMode] = useState(initialMode);
  const mode = pickedMode ?? (isWalkable ? 'WALKING' : 'DRIVING');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [storyIndex, setStoryIndex] = useState<number | null>(null);

  const totalKm = legs.reduce((sum, km) => sum + km, 0);
  const travelMinutes = legs.reduce((sum, km) => sum + estimateLegTravelMinutes(km, mode), 0);
  const isSpread = legs.some((km) => FAR_KM < km);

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
              : `, ${formatKm(totalKm)}, about ${formatDurationMinutes(travelMinutes + stops.length * STOP_DWELL_MINUTES)} with ${STOP_DWELL_MINUTES} minutes at each`)}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => setStoryIndex(0)} className="btn btn-solid">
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
          isRoute
          isEmbedded
          activeId={activeId}
          onHover={setActiveId}
          onSelect={(id) => setStoryIndex(stops.findIndex((stop) => stop.id === id))}
        />
      </div>

      {storyIndex !== null && stops[storyIndex] && (
        <StoryMode
          name={name}
          stops={stops}
          index={storyIndex}
          mode={mode}
          legKm={legs[storyIndex]}
          onIndex={setStoryIndex}
          onClose={() => setStoryIndex(null)}
        />
      )}
    </div>
  );
}

function formatKm(km: number): string {
  if (km < 0.95) return `${Math.max(50, Math.round(km * 20) * 50)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en')} km`;
}

function describeLeg(km: number, mode: TravelMode): string {
  if (km < 0.05) return 'Next door';
  if (FAR_KM < km) return `${formatKm(km)} to the next area`;
  return `${formatKm(km)}, ${formatDurationMinutes(estimateLegTravelMinutes(km, mode))} ${mode === 'WALKING' ? 'on foot' : 'by car'}`;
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

interface StoryModeProps {
  name: string;
  stops: NormalizedPin[];
  index: number;
  mode: TravelMode;
  /** Distance to the following stop. */
  legKm: number | undefined;
  onIndex: (index: number) => void;
  onClose: () => void;
}

/** One stop at a time, with its story and its song. */
function StoryMode({ name, stops, index, mode, legKm, onIndex, onClose }: StoryModeProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stop = stops[index];

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      element?.close();
      document.documentElement.style.overflow = '';
      stopAudio();
    };
  }, []);

  function go(next: number) {
    const wasPlaying = audioStore.get().status === 'playing';
    stopAudio();
    onIndex(next);
    scroller.current?.scrollTo({ top: 0 });
    if (wasPlaying) toggleAudio(stops[next]);
  }

  return (
    <dialog
      ref={dialog}
      aria-label={`${name}, stop ${index + 1} of ${stops.length}`}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto h-dvh max-h-none w-full max-w-none bg-white text-ink backdrop:bg-ink/60 md:h-[min(760px,92dvh)] md:w-[min(1080px,94vw)] md:rounded-[28px]"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5 md:pl-8">
          <p aria-live="polite" className="font-semibold">
            Stop {index + 1} of {stops.length}
          </p>
          <button
            type="button"
            aria-label="Close the trail"
            onClick={onClose}
            className="grid size-12 place-items-center rounded-full hover:bg-mist"
          >
            <CloseIcon size={24} />
          </button>
        </div>
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain md:grid md:grid-cols-2">
          <PinPicture
            key={stop.id}
            pin={stop}
            isPriority
            sizes="(width >= 48rem) 540px, 100vw"
            className="aspect-[4/3] w-full md:sticky md:top-0 md:aspect-auto md:h-full"
          />
          <div className="p-5 md:p-8">
            <h2 className="title text-[32px] leading-[1.1] md:text-[40px]">{stop.name}</h2>
            <div className="mt-2 mb-5">
              <StatusLine pin={stop} />
            </div>
            <AudioBar pin={stop} />
            {stop.story && (
              <p className="mt-6 font-serif text-[20px] leading-[1.6] whitespace-pre-line">{stop.story}</p>
            )}
            {stop.visitorTip && (
              <p className="mt-5 leading-7">
                <strong>Before you go:</strong> {stop.visitorTip}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line p-3 md:px-8 md:py-4">
          <button type="button" disabled={index === 0} onClick={() => go(index - 1)} className="btn btn-line disabled:opacity-40">
            Back
          </button>
          <p className="hidden text-center text-[15px] leading-5 text-muted sm:block">
            {legKm !== undefined && `Next: ${stops[index + 1].name}, ${describeLeg(legKm, mode)}`}
          </p>
          {index < stops.length - 1 ? (
            <button type="button" onClick={() => go(index + 1)} className="btn btn-solid">
              Next stop
            </button>
          ) : (
            <button type="button" onClick={onClose} className="btn btn-solid">
              Finish
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
