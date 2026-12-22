'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { listCities, orderStops } from '../lib/discover';
import { pinStore } from '../lib/pinStore';
import {
  STOP_DWELL_MINUTES,
  buildTasteProfileForPins,
  estimateLegTravelMinutes,
  findBestHubForTaste,
  formatDurationMinutes,
  generateSmartItinerary,
  getHaversineDistanceKm,
  requestBrowserGps,
} from '../lib/routing';
import { connectSpotify, fetchPlaylistTracks, spotifyStore } from '../lib/spotify';
import { createStore } from '../lib/store';
import type { NormalizedPin, SpotifyPlaylistTracksResponse, TravelMode } from '../lib/types';
import AddStopsButton from './AddStopsButton';
import Itinerary from './Itinerary';

interface BuiltTrail {
  name: string;
  startLabel: string;
  notice: string | null;
  mode: TravelMode;
  stopIds: string[];
  reasons: Record<string, string>;
  suggestedArtists: string[];
  missingArtists: string[];
}

const BUILT_KEY = 'versemap_built_trail';
/** Outlives the trip to Spotify and back, which reloads the page. */
const builtStore = createStore<BuiltTrail | null>(null);

function saveBuilt(trail: BuiltTrail) {
  builtStore.set(trail);
  try {
    window.sessionStorage.setItem(BUILT_KEY, JSON.stringify(trail));
  } catch {
    // Without storage the trail still shows. Only connecting Spotify afterwards would lose it.
  }
}

function restoreBuilt() {
  if (builtStore.get()) return;
  try {
    const saved = window.sessionStorage.getItem(BUILT_KEY);
    if (saved) builtStore.set(JSON.parse(saved) as BuiltTrail);
  } catch {
    // An unreadable trail is the same as none.
  }
}

const BUDGETS = [
  { minutes: 90, label: '90 minutes' },
  { minutes: 180, label: '3 hours' },
  { minutes: 360, label: '6 hours' },
  { minutes: 0, label: 'No limit' },
];

/** The rest wait behind a button. */
const ARTISTS_SHOWN = 12;

const CHIP =
  'flex min-h-12 cursor-pointer items-center rounded-full border border-line px-5 font-medium has-checked:border-plaque has-checked:bg-plaque has-checked:font-semibold has-checked:text-white has-focus-visible:outline-[3px] has-focus-visible:outline-offset-3 has-focus-visible:outline-plaque has-focus-visible:outline-solid';
const FIELD = 'select h-14 w-full truncate rounded-full border-line text-ink';

export default function TrailBuilder() {
  const pins = pinStore.use((state) => state.pins);
  const spotify = spotifyStore.use((state) => state);
  const built = builtStore.use((trail) => trail);
  const [pickedTaste, setTaste] = useState<string | null>(null);
  const [chosen, setPicked] = useState<string[]>([]);
  const [showsAllArtists, setShowsAllArtists] = useState(false);
  const [start, setStart] = useState('auto');
  const [budget, setBudget] = useState(180);
  const [mode, setMode] = useState<TravelMode>('WALKING');
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isConnected = spotify.isConnected && !spotify.needsReconnect;
  const taste = pickedTaste ?? (0 < spotify.topArtists.length ? 'top' : 'artists');
  const cities = useMemo(() => listCities(pins), [pins]);
  const artists = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pin of pins) counts.set(pin.artist, (counts.get(pin.artist) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([artist]) => artist);
  }, [pins]);
  // A link can name an artist who is not on the map. There is no chip for that, so it does not count.
  const picked = chosen.filter((artist) => artists.includes(artist));
  const byName = useMemo(() => [...pins].sort((a, b) => a.name.localeCompare(b.name)), [pins]);

  useEffect(restoreBuilt, []);

  // "Build a trail for this artist" links here with ?artist=. It is read once and then dropped from
  // the address, so coming back to this page keeps whatever was picked since.
  useEffect(() => {
    const url = new URL(window.location.href);
    const artist = url.searchParams.get('artist');
    if (!artist) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server draws this page without the query
    setTaste('artists');
    setPicked([artist]);
    url.searchParams.delete('artist');
    window.history.replaceState(null, '', url);
  }, []);

  async function build() {
    setError(null);
    setProgress('Reading the map');
    try {
      const value = taste.slice(taste.indexOf(':') + 1);
      const kind = taste === 'artists' && picked.length === 0 ? 'all' : taste.split(':')[0];
      const playlist = kind === 'playlist' ? spotify.playlists.find((item) => item.id === value) : undefined;
      let tracks: SpotifyPlaylistTracksResponse = {};
      if (kind === 'playlist') {
        setProgress(`Reading ${playlist?.name ?? 'your playlist'}`);
        tracks = await fetchPlaylistTracks(value);
        if (tracks.error) {
          setError(tracks.error);
          return;
        }
      }
      const favorites =
        kind === 'artists' ? picked : kind === 'all' ? [] : spotify.topArtists.map((artist) => artist.name);
      const profile = buildTasteProfileForPins(
        pins,
        tracks.tracks ?? [],
        tracks.artistFrequency ?? [],
        favorites,
        'ALL'
      );

      const from = await findStart(profile.scoresByPinId);
      if (!from) {
        setError('There are no landmarks to build a trail from yet.');
        return;
      }
      const { stops: chosen, metaById } = generateSmartItinerary({
        allPins: pins,
        startLat: from.lat,
        startLng: from.lng,
        startLabel: from.label,
        anchorPinId: from.anchorPinId,
        timeBudgetMinutes: budget,
        travelMode: mode,
        scoresByPinId: profile.scoresByPinId,
        seedPinIds: profile.seedPinIds,
        sourceLabel: '',
        noticeMessage: from.notice,
      });
      // The stops are chosen best match first, which zigzags. This puts them in walking order.
      const stops = orderStops(chosen, from.isFixed ? from : undefined);
      if (stops.length === 0) {
        setError(
          `Nothing fits into ${formatDurationMinutes(budget)} from ${from.label} ${mode === 'WALKING' ? 'on foot' : 'by car'}. Allow more time, or switch to ${mode === 'WALKING' ? 'driving' : 'another start'}.`
        );
        return;
      }
      saveBuilt({
        name:
          kind === 'playlist'
            ? `A trail from ${playlist?.name ?? 'your playlist'}`
            : kind === 'top'
              ? 'A trail from your top artists'
              : kind === 'artists'
                ? `A trail for ${new Intl.ListFormat('en').format(picked)}`
                : stops.every((stop) => stop.city && stop.city === stops[0].city)
                  ? `A trail in ${stops[0].city}`
                  : 'A trail across the map',
        startLabel: start === 'auto' ? stops[0].name : from.label,
        notice: from.notice,
        mode,
        stopIds: stops.map((stop) => stop.id),
        // Without a taste to match, a reason on every stop would say nothing.
        reasons:
          kind === 'all'
            ? {}
            : Object.fromEntries(stops.map((stop) => [stop.id, metaById[stop.id].matchLabel])),
        suggestedArtists: kind === 'all' ? [] : profile.suggestedArtists.map((item) => item.artist),
        missingArtists: profile.missingFromMapArtists,
      });
      requestAnimationFrame(() => document.getElementById('built-trail')?.scrollIntoView());
    } catch (failure) {
      setError(`The trail could not be built: ${failure instanceof Error ? failure.message : 'unknown error'}. Try again.`);
    } finally {
      setProgress(null);
    }
  }

  type Scores = ReturnType<typeof buildTasteProfileForPins>['scoresByPinId'];

  async function findStart(scores: Scores) {
    const bestHub = (notice: string | null) => {
      const hub = findBestHubForTaste(pins, scores, mode, budget);
      return hub && { ...hub, notice, isFixed: false };
    };
    if (start.startsWith('city:')) {
      const city = cities.find((item) => item.name === start.slice(5));
      if (city) return { lat: city.lat, lng: city.lng, label: city.name, anchorPinId: null, notice: null, isFixed: false };
    }
    if (start.startsWith('pin:')) {
      const pin = pins.find((item) => item.id === start.slice(4));
      if (pin) return { lat: pin.lat, lng: pin.lng, label: pin.name, anchorPinId: pin.id, notice: null, isFixed: true };
    }
    if (start !== 'gps') return bestHub(null);

    setProgress('Finding where you are');
    const gps = await requestBrowserGps();
    if (!gps.ok) {
      return bestHub(`We could not read your location (${gps.errorMessage}). The trail is built around the best match instead.`);
    }
    const isInReach = (pin: NormalizedPin) =>
      budget === 0 ||
      estimateLegTravelMinutes(getHaversineDistanceKm(gps.lat, gps.lng, pin.lat, pin.lng), mode) + STOP_DWELL_MINUTES <=
        budget;
    if (!pins.some(isInReach)) {
      return bestHub(
        `Nothing on the map is within ${formatDurationMinutes(budget)} of you, so the trail is built around the best match instead.`
      );
    }
    return { lat: gps.lat, lng: gps.lng, label: 'your location', anchorPinId: null, notice: null, isFixed: true };
  }

  const builtStops = built
    ? built.stopIds.map((id) => pins.find((pin) => pin.id === id)).filter((pin) => pin !== undefined)
    : [];

  return (
    <>
      <section id="build" className="page pt-16 md:pt-24">
        <h2 className="title text-[34px] leading-tight md:text-[48px]">Build a trail around your music</h2>
        <p className="mt-3 max-w-[56ch] text-lg leading-7 text-muted">
          Say what you like to hear, where you start and how long you have. We pick the stops and the order.
        </p>

        <form
          className="mt-8 grid grid-cols-1 gap-x-8 gap-y-7 rounded-[28px] p-6 shadow-float md:p-10 lg:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            build();
          }}
        >
          <div>
            <label htmlFor="trail-taste" className="mb-2 block font-semibold">
              Music
            </label>
            <select id="trail-taste" value={taste} onChange={(event) => setTaste(event.target.value)} className={FIELD}>
              <option value="artists">My favorite artists</option>
              <option value="all">Everything on the map</option>
              {0 < spotify.topArtists.length && <option value="top">My top Spotify artists</option>}
              {0 < spotify.playlists.length && (
                <optgroup label="My playlists">
                  {spotify.playlists.map((playlist) => (
                    <option key={playlist.id} value={`playlist:${playlist.id}`}>
                      {playlist.name} ({playlist.trackCount} songs)
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {spotify.isLoading ? (
              <p role="status" className="mt-3 text-muted">
                Reading your Spotify artists and playlists
              </p>
            ) : (
              (!isConnected || spotify.error) && (
                <p className="mt-2 flex flex-wrap items-center gap-x-3 text-muted">
                  {spotify.error ?? 'Use your own playlists and top artists.'}
                  <button
                    type="button"
                    onClick={connectSpotify}
                    className="min-h-11 font-semibold text-plaque underline underline-offset-4"
                  >
                    {spotify.isConnected ? 'Reconnect Spotify' : 'Connect Spotify'}
                  </button>
                </p>
              )
            )}
          </div>

          <div>
            <label htmlFor="trail-start" className="mb-2 block font-semibold">
              Start
            </label>
            <select id="trail-start" value={start} onChange={(event) => setStart(event.target.value)} className={FIELD}>
              <option value="auto">Wherever fits best</option>
              <option value="gps">Where I am now</option>
              <optgroup label="A city">
                {cities.map((city) => (
                  <option key={city.name} value={`city:${city.name}`}>
                    {city.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="A landmark">
                {byName.map((pin) => (
                  <option key={pin.id} value={`pin:${pin.id}`}>
                    {pin.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {taste === 'artists' && 0 < artists.length && (
            <fieldset className="lg:col-span-2">
              <legend className="font-semibold">Pick your favorite artists</legend>
              <p className="mt-1 mb-3 text-muted">As many as you like. Pick none to use everything on the map.</p>
              <div className="flex flex-wrap gap-2.5">
                {artists
                  .filter((artist, index) => showsAllArtists || index < ARTISTS_SHOWN || picked.includes(artist))
                  .map((artist) => (
                    <label key={artist} className={CHIP}>
                      <input
                        type="checkbox"
                        checked={picked.includes(artist)}
                        onChange={(event) =>
                          setPicked(event.target.checked ? [...picked, artist] : picked.filter((name) => name !== artist))
                        }
                        className="sr-only"
                      />
                      {artist}
                    </label>
                  ))}
                {!showsAllArtists && ARTISTS_SHOWN < artists.length && (
                  <button
                    type="button"
                    onClick={() => setShowsAllArtists(true)}
                    className="min-h-12 px-2 font-semibold text-plaque underline underline-offset-4"
                  >
                    Show all {artists.length} artists
                  </button>
                )}
              </div>
            </fieldset>
          )}

          <Choice
            legend="Time"
            name="trail-budget"
            options={BUDGETS.map((option) => [option.minutes, option.label])}
            value={budget}
            onChange={setBudget}
          />
          <Choice
            legend="Getting around"
            name="trail-mode"
            options={[
              ['WALKING', 'Walking'],
              ['DRIVING', 'Driving'],
            ]}
            value={mode}
            onChange={setMode}
          />

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:col-span-2">
            <button type="submit" disabled={pins.length === 0 || progress !== null} className="btn btn-solid min-h-14 px-8">
              Build my trail
            </button>
            {progress && (
              <p role="status" className="text-muted">
                {progress}
              </p>
            )}
            {error && (
              <p role="alert" className="max-w-[60ch] text-alert">
                {error}
              </p>
            )}
          </div>
        </form>
      </section>

      {built && 0 < builtStops.length && (
        <section id="built-trail" className="page pt-16">
          <h2 className="title text-[34px] leading-tight md:text-[48px]">{built.name}</h2>
          <p className="mt-3 mb-6 max-w-[60ch] text-lg leading-7 text-muted">
            {built.notice ?? `Starts from ${built.startLabel}.`}
          </p>
          <Itinerary
            key={built.stopIds.join()}
            name={built.name}
            stops={builtStops}
            initialMode={built.mode}
            reasons={built.reasons}
          >
            <AddStopsButton ids={built.stopIds} />
          </Itinerary>
          {(0 < built.suggestedArtists.length || 0 < built.missingArtists.length) && (
            <div className="mt-12 rounded-[28px] bg-mist p-6 md:p-10">
              {0 < built.suggestedArtists.length && (
                <>
                  <h3 className="title text-[26px] leading-tight">Artists near your taste</h3>
                  <ul className="mt-4 flex flex-wrap gap-3">
                    {built.suggestedArtists.map((artist) => (
                      <li key={artist}>
                        <Link
                          href={`/explore?artist=${encodeURIComponent(artist)}`}
                          className="flex min-h-11 items-center rounded-full bg-white px-5 font-medium hover:text-plaque"
                        >
                          {artist}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {0 < built.missingArtists.length && (
                <p className="mt-6 max-w-[70ch] leading-7">
                  Not on the map yet: {built.missingArtists.join(', ')}.
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}

interface ChoiceProps<Value extends string | number> {
  legend: string;
  name: string;
  options: [value: Value, label: string][];
  value: Value;
  onChange: (value: Value) => void;
}

function Choice<Value extends string | number>({ legend, name, options, value, onChange }: ChoiceProps<Value>) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map(([option, label]) => (
          <label
            key={option}
            className={CHIP}
          >
            <input
              type="radio"
              name={name}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
