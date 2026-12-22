'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { audioStore, stopAudio, toggleAudio } from '../lib/audio';
import { describeSong } from '../lib/pinData';
import { fetchPinDetails } from '../lib/pins';
import { FAR_KM, describeLeg, formatKm, getHaversineDistanceKm, requestBrowserGps } from '../lib/routing';
import type { NormalizedPin, PinDetails, RouteLeg, TravelMode } from '../lib/types';
import AudioBar from './AudioBar';
import { CloseIcon, LocateIcon } from './icons';
import LazyMap from './LazyMap';
import NoticeBar from './NoticeBar';
import { StatusLine } from './PinCard';
import PinPicture from './PinPicture';

interface WalkModeProps {
  name: string;
  stops: NormalizedPin[];
  legs: RouteLeg[];
  isStraight: boolean;
  mode: TravelMode;
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
}

/** One stop at a time: the way to it on the map, its story and its song. */
export default function WalkMode({ name, stops, legs, isStraight, mode, index, onIndex, onClose }: WalkModeProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState<{ isBusy: boolean; text: string | null }>({ isBusy: false, text: null });
  const { details, error, reload } = useDetails(stops);
  const stop = stops[index];
  const detail = details?.find((pin) => pin.id === stop.id);
  const nextLeg = legs[index];

  // The song is left alone on the way out: the player at the bottom of the page takes over.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      element?.close();
      document.documentElement.style.overflow = '';
    };
  }, []);

  function go(next: number) {
    if (next === index) return;
    const wasPlaying = audioStore.get().status === 'playing';
    stopAudio();
    onIndex(next);
    setLocating({ isBusy: false, text: null });
    scroller.current?.scrollTo({ top: 0 });
    if (wasPlaying) toggleAudio(stops[next]);
  }

  /** Asks for the position only when pressed. */
  async function findNearest() {
    setLocating({ isBusy: true, text: null });
    const spot = await requestBrowserGps();
    if (!spot.ok) {
      setLocating({
        isBusy: false,
        text: `Your position could not be read: ${spot.errorMessage.replace(/\.$/, '')}. Allow location for this site in your browser, then try again.`,
      });
      return;
    }
    const kms = stops.map((other) => getHaversineDistanceKm(spot.lat, spot.lng, other.lat, other.lng));
    const nearest = kms.indexOf(Math.min(...kms));
    const isNear = kms[nearest] <= FAR_KM;
    setMe(isNear ? { lat: spot.lat, lng: spot.lng } : null);
    if (isNear) go(nearest);
    setLocating({
      isBusy: false,
      text: isNear
        ? `${stops[nearest].name} is the nearest stop, ${formatKm(kms[nearest])} from you in a straight line.`
        : `You are ${formatKm(kms[nearest])} from the nearest stop, so the trail stays where it is.`,
    });
  }

  return (
    <dialog
      ref={dialog}
      aria-label={`${name}, stop ${index + 1} of ${stops.length}`}
      onCancel={onClose}
      className="walk-mode m-0 h-dvh max-h-none w-full max-w-none bg-white text-ink"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 border-b border-line py-1.5 pr-2 pl-5 md:pl-8">
          <p aria-live="polite" className="flex-none font-semibold">
            Stop {index + 1} of {stops.length}
          </p>
          <p className="title min-w-0 flex-1 truncate px-4 text-center text-[20px] max-sm:invisible">{name}</p>
          <button
            type="button"
            onClick={findNearest}
            disabled={locating.isBusy}
            className="flex min-h-11 flex-none items-center gap-2 rounded-full px-4 font-semibold text-plaque hover:bg-mist disabled:opacity-60"
          >
            <LocateIcon />
            {locating.isBusy ? 'Finding you' : 'Near me'}
          </button>
          <button
            type="button"
            aria-label="Close the trail"
            onClick={onClose}
            className="grid size-12 flex-none place-items-center rounded-full hover:bg-mist"
          >
            <CloseIcon size={24} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[36%_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_minmax(360px,42%)] md:grid-rows-1 xl:grid-cols-[minmax(0,1fr)_500px]">
          <div className="min-h-0 min-w-0 bg-mist">
            <LazyMap
              label={`Map of ${name}, at stop ${index + 1}`}
              pins={stops}
              legs={legs}
              isStraight={isStraight}
              focusIndex={index}
              activeId={stop.id}
              me={me}
              onSelect={(id) => {
                if (id) go(stops.findIndex((other) => other.id === id));
              }}
            />
          </div>

          <div ref={scroller} className="min-h-0 overflow-y-auto overscroll-contain">
            {locating.text && (
              <p role="status" className="bg-mist px-5 py-3 text-[15px] leading-6 md:px-8">
                {locating.text}
              </p>
            )}
            <div key={stop.id} className="stop-card">
              <PinPicture
                pin={stop}
                isPriority
                sizes="(width >= 80rem) 500px, (width >= 48rem) 42vw, 100vw"
                className="aspect-[16/10] w-full max-md:hidden"
              />
              <div className="p-5 md:p-8">
                <div className="flex gap-4">
                  <PinPicture pin={stop} sizes="88px" className="size-[88px] flex-none rounded-2xl md:hidden" />
                  <div className="min-w-0">
                    <h2 className="title text-[28px] leading-[1.1] md:text-[38px]">{stop.name}</h2>
                    <p className="mt-1.5 leading-6 text-muted">{describeSong(stop)}</p>
                    <StatusLine pin={stop} />
                  </div>
                </div>
                <div className="mt-5">
                  <AudioBar pin={detail ?? stop} />
                </div>
                {!details && !error && (
                  <div aria-busy="true" className="mt-6 animate-pulse">
                    <p role="status" className="sr-only">
                      Loading the story
                    </p>
                    {['w-full', 'w-11/12', 'w-full', 'w-2/3'].map((width, line) => (
                      <div key={line} className={`mb-3 h-5 rounded-md bg-mist ${width}`} />
                    ))}
                  </div>
                )}
                {error && (
                  <div role="alert" className="mt-6">
                    <p className="leading-7">{error}</p>
                    <button type="button" onClick={reload} className="btn btn-line mt-3">
                      Try again
                    </button>
                  </div>
                )}
                {detail?.story && (
                  <p className="mt-6 font-serif text-[20px] leading-[1.6] whitespace-pre-line">{detail.story}</p>
                )}
                {detail?.visitorTip && (
                  <p className="mt-5 leading-7">
                    <strong>Before you go:</strong> {detail.visitorTip}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line p-3 md:flex-nowrap md:px-8 md:py-4">
          <p className="order-first min-w-0 basis-full truncate px-2 text-center text-[15px] leading-5 md:order-none md:basis-auto">
            {nextLeg ? (
              <>
                <span className="font-semibold">{describeLeg(nextLeg, mode)}</span>
                <span className="text-muted"> to {stops[index + 1].name}</span>
              </>
            ) : (
              <span className="text-muted">This is the last stop.</span>
            )}
          </p>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => go(index - 1)}
            className="btn btn-line disabled:opacity-40 md:order-first"
          >
            Previous stop
          </button>
          {nextLeg ? (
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
      {/* The page's own notices are out of reach behind an open dialog. */}
      <NoticeBar />
    </dialog>
  );
}

/** Lists leave the stories out, so they are read when the walk starts. */
function useDetails(stops: NormalizedPin[]) {
  const [answer, setAnswer] = useState<{ details: PinDetails[] | null; error: string | null }>({
    details: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  const ids = stops.map((stop) => stop.id).join();

  useEffect(() => {
    let isCurrent = true;
    fetchPinDetails(ids.split(',')).then(
      (details) => {
        if (isCurrent) setAnswer({ details, error: null });
      },
      (error: unknown) => {
        if (isCurrent) {
          setAnswer({ details: null, error: error instanceof Error ? error.message : 'The stories could not load.' });
        }
      }
    );
    return () => {
      isCurrent = false;
    };
  }, [ids, attempt]);

  return {
    ...answer,
    reload: () => {
      setAnswer({ details: null, error: null });
      setAttempt(attempt + 1);
    },
  };
}
