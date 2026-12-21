import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import {
  STOP_DWELL_MINUTES,
  buildGoogleMapsDirectionsUrl,
  buildTasteProfileForPins,
  calculateTotalRouteDistanceKm,
  estimateLegTravelMinutes,
  findBestHubForTaste,
  formatDurationMinutes,
  generateSmartItinerary,
  getHaversineDistanceKm,
  optimizeStopsNearestNeighbor,
  requestBrowserGps,
} from '../lib/routing';
import { ERA_PRESETS, TOUR_STORAGE_KEY } from '../lib/types';
import type {
  CityHubPreset,
  NormalizedPin,
  RecommendedArtistSummary,
  RouteMatchTag,
  SmartRouteSummary,
  SmartStopMetadata,
  SpotifyArtistFrequencyItem,
  SpotifyExportApiResponse,
  SpotifyExportTrackPayload,
  SpotifyPlaylistSummary,
  SpotifyPlaylistTracksResponse,
  SpotifyProfileTasteResponse,
  SpotifyTopArtistItem,
  TimeBudgetPreset,
  TravelMode,
} from '../lib/types';

const CITY_HUB_PRESETS: CityHubPreset[] = [
  { id: 'HUB_NYC', label: 'New York City', lat: 40.7308, lng: -74.0027 },
  { id: 'HUB_LONDON', label: 'London', lat: 51.5155, lng: -0.1419 },
  { id: 'HUB_LA', label: 'Los Angeles', lat: 34.085, lng: -118.39 },
  { id: 'HUB_LIVERPOOL', label: 'Liverpool', lat: 53.4084, lng: -2.9916 },
  { id: 'HUB_WOODSTOCK', label: 'Woodstock, NY', lat: 42.0409, lng: -74.1182 },
];

const TIME_BUDGET_PRESETS: TimeBudgetPreset[] = [
  { minutes: 90, shortLabel: '1.5h', fullLabel: '1.5 Hours (Quick Walk)' },
  { minutes: 180, shortLabel: '3h', fullLabel: '3 Hours (Afternoon)' },
  { minutes: 360, shortLabel: '6h', fullLabel: '6 Hours (Full Day)' },
  { minutes: 0, shortLabel: 'Road Trip', fullLabel: 'Full Road Trip (Unlimited)' },
];

function getMatchBadgeStyle(tag: RouteMatchTag): {
  bg: string;
  border: string;
  color: string;
} {
  if (tag === 'PLAYLIST_TRACK') {
    return {
      bg: 'rgba(29, 185, 84, 0.16)',
      border: 'rgba(29, 185, 84, 0.5)',
      color: '#4ade80',
    };
  }
  if (tag === 'ARTIST_MATCH') {
    return {
      bg: 'rgba(245, 158, 11, 0.16)',
      border: 'rgba(245, 158, 11, 0.5)',
      color: '#fbbf24',
    };
  }
  if (tag === 'RECOMMENDED') {
    return {
      bg: 'rgba(168, 85, 247, 0.16)',
      border: 'rgba(168, 85, 247, 0.5)',
      color: '#d8b4fe',
    };
  }
  return {
    bg: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.2)',
    color: '#d4d4d8',
  };
}

interface TourBusTrayProps {
  mapRef: RefObject<MapRef | null>;
  isMobile: boolean;
  loading: boolean;
  pins: NormalizedPin[];
  selectedArtist: string;
  selectedEra: string;
  handleEraChange: (eraId: string) => void;
  setSelectedPin: Dispatch<SetStateAction<NormalizedPin | null>>;
  tourStops: NormalizedPin[];
  setTourStops: Dispatch<SetStateAction<NormalizedPin[]>>;
  isRouteOptimized: boolean;
  setIsRouteOptimized: Dispatch<SetStateAction<boolean>>;
  isTourTrayOpen: boolean;
  setIsTourTrayOpen: Dispatch<SetStateAction<boolean>>;
  tourTrayTab: 'BUILDER' | 'ITINERARY';
  setTourTrayTab: Dispatch<SetStateAction<'BUILDER' | 'ITINERARY'>>;
  smartRouteSummary: SmartRouteSummary | null;
  setSmartRouteSummary: Dispatch<SetStateAction<SmartRouteSummary | null>>;
  exportedPlaylistUrl: string | null;
  setExportedPlaylistUrl: Dispatch<SetStateAction<string | null>>;
  exportedPlaylistMeta: string | null;
  setExportedPlaylistMeta: Dispatch<SetStateAction<string | null>>;
  spotifyStatusError: string | null;
  setSpotifyStatusError: Dispatch<SetStateAction<string | null>>;
  resetSpotifyExportFeedback: () => void;
  flyToFrameStops: (stops: NormalizedPin[]) => void;
  handleSelectSuggestedArtist: (artistName: string) => void;
}

export default function TourBusTray({
  mapRef,
  isMobile,
  loading,
  pins,
  selectedArtist,
  selectedEra,
  handleEraChange,
  setSelectedPin,
  tourStops,
  setTourStops,
  isRouteOptimized,
  setIsRouteOptimized,
  isTourTrayOpen,
  setIsTourTrayOpen,
  tourTrayTab,
  setTourTrayTab,
  smartRouteSummary,
  setSmartRouteSummary,
  exportedPlaylistUrl,
  setExportedPlaylistUrl,
  exportedPlaylistMeta,
  setExportedPlaylistMeta,
  spotifyStatusError,
  setSpotifyStatusError,
  resetSpotifyExportFeedback,
  flyToFrameStops,
  handleSelectSuggestedArtist,
}: TourBusTrayProps) {
  // --- SPOTIFY OAUTH & EXPORT STATE ---
  const [isSpotifyConnected, setIsSpotifyConnected] = useState(false);
  const [isExportingPlaylist, setIsExportingPlaylist] = useState(false);

  // --- SPOTIFY INBOUND TASTE & SMART ROUTE BUILDER STATE ---
  const [topArtists, setTopArtists] = useState([] as SpotifyTopArtistItem[]);
  const [userPlaylists, setUserPlaylists] = useState([] as SpotifyPlaylistSummary[]);
  const [tasteLoading, setTasteLoading] = useState(false);
  const [tasteError, setTasteError] = useState(null as string | null);
  const [tasteNeedsReconnect, setTasteNeedsReconnect] = useState(false);

  const [tasteSource, setTasteSource] = useState('TOP_ARTISTS');
  const [startLocationMode, setStartLocationMode] = useState('AUTO_BEST_HUB');
  const [timeBudgetMinutes, setTimeBudgetMinutes] = useState(180);
  const [travelMode, setTravelMode] = useState('DRIVING' as TravelMode);

  const [isBuildingSmartRoute, setIsBuildingSmartRoute] = useState(false);
  const [smartBuilderStatus, setSmartBuilderStatus] = useState(null as string | null);
  const [smartStopMetaById, setSmartStopMetaById] = useState(
    {} as Record<string, SmartStopMetadata>
  );
  const [suggestedArtists, setSuggestedArtists] = useState(
    [] as RecommendedArtistSummary[]
  );
  const [missingFromMapArtists, setMissingFromMapArtists] = useState([] as string[]);

  const loadSpotifyTasteProfile = async function () {
    setTasteLoading(true);
    setTasteError(null);
    setTasteNeedsReconnect(false);

    try {
      const response = await fetch('/api/spotify/profile-taste', {
        method: 'GET',
        cache: 'no-store',
      });
      const data = (await response.json()) as SpotifyProfileTasteResponse;

      if (response.status === 401 || response.status === 403 || data.needsReconnect) {
        setTasteNeedsReconnect(true);
        setTasteError(
          data.error ||
            'Reconnect Spotify to grant playlist & listening-history read permissions.'
        );
        setTopArtists([]);
        setUserPlaylists([]);
        setTasteLoading(false);
        return;
      }

      if (!response.ok) {
        setTasteError(data.error || `Could not load Spotify taste profile (${response.status}).`);
        setTasteLoading(false);
        return;
      }

      const loadedArtists = Array.isArray(data.topArtists) ? data.topArtists : [];
      const loadedPlaylists = Array.isArray(data.playlists) ? data.playlists : [];
      setTopArtists(loadedArtists);
      setUserPlaylists(loadedPlaylists);

      if (0 < loadedPlaylists.length && tasteSource === 'MAP_FILTER') {
        setTasteSource('TOP_ARTISTS');
      }
      setTasteLoading(false);
    } catch (err: any) {
      setTasteError('Network error while loading your Spotify playlists and top artists.');
      setTasteLoading(false);
    }
  };

  // --- CHECK SPOTIFY AUTH STATE ON LOAD ---
  useEffect(function () {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const spotifyFlag = urlParams.get('spotify');
      const spotifyErr = urlParams.get('spotify_error');

      if (spotifyFlag === 'connected') {
        setIsSpotifyConnected(true);
        setIsTourTrayOpen(true);
        setTourTrayTab('BUILDER');
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (e) {
          // Ignore history replace errors
        }
      }

      if (spotifyErr) {
        setSpotifyStatusError(`Spotify login failed (${spotifyErr}). Please try again.`);
        setIsTourTrayOpen(true);
      }

      if (document.cookie.indexOf('spotify_connected=true') !== -1) {
        setIsSpotifyConnected(true);
      }
    }

    fetch('/api/spotify/export-playlist', { method: 'GET' })
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (data && data.authenticated) {
          setIsSpotifyConnected(true);
          loadSpotifyTasteProfile();
        }
      })
      .catch(function () {
        // Ignore silent status check errors
      });
  }, []);

  const handleConnectSpotify = function () {
    try {
      const stopIds = tourStops.map(function (stop) {
        return String(stop.id);
      });
      if (0 < stopIds.length) {
        window.sessionStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(stopIds));
      }
    } catch (e) {
      // Ignore storage errors
    }
    window.location.href = '/api/spotify/login';
  };

  const handleExportSpotifyPlaylist = async function (routePins: NormalizedPin[]) {
    if (routePins.length === 0) return;

    setIsExportingPlaylist(true);
    setSpotifyStatusError(null);
    setExportedPlaylistUrl(null);
    setExportedPlaylistMeta(null);

    const tracksPayload: SpotifyExportTrackPayload[] = routePins
      .map(function (pin: NormalizedPin) {
        const rawSong = String(pin.songOrAlbum || pin.title || '').trim();
        const rawArtist = String(pin.artist || '').trim();
        return {
          artist: rawArtist,
          song: rawSong,
        };
      })
      .filter(function (item: SpotifyExportTrackPayload) {
        return Boolean(item.artist || item.song);
      });

    try {
      const response = await fetch('/api/spotify/export-playlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tracks: tracksPayload,
        }),
      });

      const result = (await response.json()) as SpotifyExportApiResponse;

      if (response.status === 401) {
        setIsSpotifyConnected(false);
        setTasteNeedsReconnect(true);
        setSpotifyStatusError('Spotify session expired. Please click Connect Spotify.');
        setIsExportingPlaylist(false);
        return;
      }

      if (!response.ok || !result.success || !result.playlistUrl) {
        setSpotifyStatusError(result.error || 'Failed to generate Spotify playlist.');
        setIsExportingPlaylist(false);
        return;
      }

      setExportedPlaylistUrl(result.playlistUrl);
      setExportedPlaylistMeta(
        `Added ${result.matchedCount} of ${result.totalRequested} stops to "${result.playlistName}"`
      );
      setIsExportingPlaylist(false);
    } catch (err: any) {
      setSpotifyStatusError('Network error while contacting Spotify export route.');
      setIsExportingPlaylist(false);
    }
  };

  const handleBuildSmartRoute = async function () {
    if (pins.length === 0) {
      setTasteError('Pins are still loading from Supabase. Please wait a second.');
      return;
    }

    setIsBuildingSmartRoute(true);
    setTasteError(null);
    setSpotifyStatusError(null);
    setExportedPlaylistUrl(null);
    setExportedPlaylistMeta(null);

    try {
      let activePlaylistTracks: SpotifyExportTrackPayload[] = [];
      let activePlaylistArtistFreq: SpotifyArtistFrequencyItem[] = [];
      let activeTopArtistNames: string[] = [];
      let sourceLabel = 'Current Map Artists';

      // 1. Resolve Taste Input Source
      if (tasteSource.indexOf('PLAYLIST:') === 0) {
        const playlistId = tasteSource.replace('PLAYLIST:', '').trim();
        const plObj = userPlaylists.find(function (p: SpotifyPlaylistSummary) {
          return p.id === playlistId;
        });
        sourceLabel = plObj ? `Playlist: ${plObj.name}` : 'Selected Spotify Playlist';
        setSmartBuilderStatus(`Scanning tracks in "${plObj ? plObj.name : 'playlist'}"...`);

        const tracksRes = await fetch(
          `/api/spotify/playlist-tracks?playlistId=${encodeURIComponent(playlistId)}`,
          { method: 'GET', cache: 'no-store' }
        );
        const tracksData = (await tracksRes.json()) as SpotifyPlaylistTracksResponse;

        if (tracksRes.status === 401 || tracksRes.status === 403 || tracksData.needsReconnect) {
          setTasteNeedsReconnect(true);
          setTasteError(
            tracksData.error || 'Reconnect Spotify to grant playlist read permissions.'
          );
          setIsBuildingSmartRoute(false);
          setSmartBuilderStatus(null);
          return;
        }

        if (!tracksRes.ok) {
          setTasteError(
            tracksData.error || `Could not read playlist tracks (${tracksRes.status}).`
          );
          setIsBuildingSmartRoute(false);
          setSmartBuilderStatus(null);
          return;
        }

        activePlaylistTracks = Array.isArray(tracksData.tracks) ? tracksData.tracks : [];
        activePlaylistArtistFreq = Array.isArray(tracksData.artistFrequency)
          ? tracksData.artistFrequency
          : [];
        activeTopArtistNames = topArtists.map(function (a: SpotifyTopArtistItem) {
          return a.name;
        });
      } else if (tasteSource === 'TOP_ARTISTS') {
        activeTopArtistNames = topArtists.map(function (a: SpotifyTopArtistItem) {
          return a.name;
        });
        sourceLabel =
          0 < activeTopArtistNames.length
            ? `Your Top ${activeTopArtistNames.length} Spotify Artists`
            : 'Map Favorites (Connect Spotify for Personal Taste)';
      } else {
        sourceLabel =
          selectedArtist !== 'ALL' ? `Artist Filter: ${selectedArtist}` : 'All VerseMap Landmarks';
      }

      // 2. Score every pin and generate artist suggestions
      setSmartBuilderStatus('Scoring landmarks against your taste...');
      const tasteEval = buildTasteProfileForPins(
        pins,
        activePlaylistTracks,
        activePlaylistArtistFreq,
        activeTopArtistNames,
        selectedArtist
      );

      // 3. Resolve starting coordinates & fallback logic
      let startLat = 40.7308;
      let startLng = -74.0027;
      let startLabel = 'New York City';
      let anchorPinId: string | null = null;
      let noticeMessage: string | null = null;

      if (startLocationMode === 'AUTO_BEST_HUB') {
        const bestHub = findBestHubForTaste(
          pins,
          tasteEval.scoresByPinId,
          travelMode,
          timeBudgetMinutes
        );
        if (bestHub) {
          startLat = bestHub.lat;
          startLng = bestHub.lng;
          startLabel = `Best Hub: ${bestHub.label}`;
          anchorPinId = bestHub.anchorPinId;
        }
      } else if (startLocationMode === 'MY_GPS') {
        setSmartBuilderStatus('Checking your GPS location...');
        const gpsResult = await requestBrowserGps();
        if (!gpsResult.ok) {
          const fallbackHub = findBestHubForTaste(
            pins,
            tasteEval.scoresByPinId,
            travelMode,
            timeBudgetMinutes
          );
          if (fallbackHub) {
            startLat = fallbackHub.lat;
            startLng = fallbackHub.lng;
            startLabel = `Auto Hub: ${fallbackHub.label}`;
            anchorPinId = fallbackHub.anchorPinId;
          }
          noticeMessage = `GPS unavailable (${gpsResult.errorMessage}). Switched to your best taste hub nearby.`;
        } else {
          // Verify whether any pin is reachable within the selected time budget from GPS
          const anyReachable = pins.some(function (p: NormalizedPin) {
            if (timeBudgetMinutes === 0) return true;
            const dKm = getHaversineDistanceKm(gpsResult.lat, gpsResult.lng, p.lat, p.lng);
            const tMins = estimateLegTravelMinutes(dKm, travelMode);
            return tMins + STOP_DWELL_MINUTES <= timeBudgetMinutes;
          });

          if (!anyReachable) {
            const fallbackHub = findBestHubForTaste(
              pins,
              tasteEval.scoresByPinId,
              travelMode,
              timeBudgetMinutes
            );
            if (fallbackHub) {
              startLat = fallbackHub.lat;
              startLng = fallbackHub.lng;
              startLabel = `Auto Hub: ${fallbackHub.label}`;
              anchorPinId = fallbackHub.anchorPinId;
            }
            noticeMessage = `No VerseMap landmarks are reachable from your GPS within ${formatDurationMinutes(
              timeBudgetMinutes
            )} (${travelMode === 'WALKING' ? 'walking' : 'driving'}), so we auto-selected the best hub for your taste.`;
          } else {
            startLat = gpsResult.lat;
            startLng = gpsResult.lng;
            startLabel = 'Your GPS Location';
          }
        }
      } else if (startLocationMode.indexOf('PIN:') === 0) {
        const chosenId = startLocationMode.replace('PIN:', '').trim();
        const foundPin = pins.find(function (p: NormalizedPin) {
          return String(p.id) === chosenId;
        });
        if (foundPin) {
          startLat = foundPin.lat;
          startLng = foundPin.lng;
          startLabel = foundPin.title;
          anchorPinId = String(foundPin.id);
        }
      } else {
        const preset = CITY_HUB_PRESETS.find(function (h: CityHubPreset) {
          return h.id === startLocationMode;
        });
        if (preset) {
          startLat = preset.lat;
          startLng = preset.lng;
          startLabel = preset.label;
        }
      }

      // 4. Run greedy time-constrained orienteering routing engine
      setSmartBuilderStatus('Optimizing stops to fit your time budget...');
      const itinerary = generateSmartItinerary({
        allPins: pins,
        startLat: startLat,
        startLng: startLng,
        startLabel: startLabel,
        anchorPinId: anchorPinId,
        timeBudgetMinutes: timeBudgetMinutes,
        travelMode: travelMode,
        scoresByPinId: tasteEval.scoresByPinId,
        seedPinIds: tasteEval.seedPinIds,
        sourceLabel: sourceLabel,
        noticeMessage: noticeMessage,
      });

      if (itinerary.stops.length === 0) {
        setTasteError(
          `No stops fit within ${formatDurationMinutes(
            timeBudgetMinutes
          )} starting from ${startLabel} (${
            travelMode === 'WALKING' ? 'walking' : 'driving'
          }). Try switching to Driving or choosing a longer time budget.`
        );
        setIsBuildingSmartRoute(false);
        setSmartBuilderStatus(null);
        return;
      }

      // 5. Apply generated route, draw glowing line, fly map camera, open Itinerary tab
      setTourStops(itinerary.stops);
      setSmartStopMetaById(itinerary.metaById);
      setSmartRouteSummary(itinerary.summary);
      setSuggestedArtists(tasteEval.suggestedArtists);
      setMissingFromMapArtists(tasteEval.missingFromMapArtists);
      setIsRouteOptimized(true);
      setIsTourTrayOpen(true);
      setTourTrayTab('ITINERARY');
      setSelectedPin(null);
      flyToFrameStops(itinerary.stops);

      setSmartBuilderStatus(null);
      setIsBuildingSmartRoute(false);
    } catch (err: any) {
      setTasteError('Unexpected error while generating your smart route.');
      setSmartBuilderStatus(null);
      setIsBuildingSmartRoute(false);
    }
  };

  const sortedPinsForStartSelect: NormalizedPin[] = useMemo(
    function () {
      return [...pins].sort(function (a: NormalizedPin, b: NormalizedPin) {
        return a.title.localeCompare(b.title);
      });
    },
    [pins]
  );

  const handleRemoveTourStop = function (pinId: string | number) {
    setIsRouteOptimized(false);
    setSmartRouteSummary(null);
    resetSpotifyExportFeedback();
    setTourStops(
      tourStops.filter(function (stop) {
        return String(stop.id) !== String(pinId);
      })
    );
  };

  const handleClearTourStops = function () {
    setTourStops([]);
    setIsRouteOptimized(false);
    setSmartRouteSummary(null);
    setSmartStopMetaById({});
    resetSpotifyExportFeedback();
  };

  const handleOptimizeRoute = function () {
    if (tourStops.length < 2) return;
    const optimized = optimizeStopsNearestNeighbor(tourStops);
    const updatedMeta: Record<string, SmartStopMetadata> = {};
    let totalTravel = 0;
    let totalDwell = 0;
    let totalKm = 0;

    for (let i = 0; i < optimized.length; i = i + 1) {
      const stop = optimized[i];
      const idStr = String(stop.id);
      let legKm = 0;
      let legMins = 0;
      if (0 < i) {
        legKm = getHaversineDistanceKm(
          optimized[i - 1].lat,
          optimized[i - 1].lng,
          stop.lat,
          stop.lng
        );
        legMins = estimateLegTravelMinutes(legKm, travelMode);
      }
      const prevMeta = smartStopMetaById[idStr];
      updatedMeta[idStr] = {
        pinId: idStr,
        legDistanceKm: legKm,
        legTravelMinutes: legMins,
        dwellMinutes: STOP_DWELL_MINUTES,
        matchTag: prevMeta ? prevMeta.matchTag : 'MANUAL',
        matchLabel: prevMeta ? prevMeta.matchLabel : 'Manual Stop',
        score: prevMeta ? prevMeta.score : 10,
      };
      totalKm = totalKm + legKm;
      totalTravel = totalTravel + legMins;
      totalDwell = totalDwell + STOP_DWELL_MINUTES;
    }

    setTourStops(optimized);
    setSmartStopMetaById(updatedMeta);
    setSmartRouteSummary({
      startLabel: optimized[0].title,
      totalDurationMinutes: totalTravel + totalDwell,
      budgetMinutes: 0,
      totalDistanceKm: totalKm,
      totalTravelMinutes: totalTravel,
      totalDwellMinutes: totalDwell,
      travelMode: travelMode,
      noticeMessage: null,
      sourceLabel: 'Optimized Manual Stops',
    });
    setIsRouteOptimized(true);
    flyToFrameStops(optimized);
  };

  const totalRouteKm: number = useMemo(
    function () {
      if (smartRouteSummary) {
        return smartRouteSummary.totalDistanceKm;
      }
      return calculateTotalRouteDistanceKm(tourStops);
    },
    [tourStops, smartRouteSummary]
  );

  const handleExportDirections = function () {
    if (tourStops.length < 2) return;
    const directionsUrl = buildGoogleMapsDirectionsUrl(tourStops, travelMode);
    window.open(directionsUrl, '_blank', 'noopener,noreferrer');
  };

  const canOptimizeRoute = 2 <= tourStops.length;
  const canExportSpotify = 0 < tourStops.length && !isExportingPlaylist;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 20,
        left: 16,
        right: isMobile ? 16 : 'auto',
        zIndex: 15,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 10,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          backgroundColor: 'rgba(15, 15, 20, 0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: 12,
          padding: 8,
          maxWidth: isMobile ? '92vw' : '68vw',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '0 8px',
            fontSize: 11,
            fontWeight: 700,
            color: '#fbbf24',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          ⏳ Era Time-Machine:
        </div>
        {ERA_PRESETS.map(function (era) {
          const active = selectedEra === era.id;
          return (
            <button
              key={era.id}
              onClick={function () {
                handleEraChange(era.id);
              }}
              title={era.description}
              style={{
                padding: isMobile ? '6px 10px' : '7px 12px',
                borderRadius: 8,
                fontSize: isMobile ? 11 : 12,
                fontWeight: 600,
                cursor: 'pointer',
                border: active ? '1px solid #f59e0b' : '1px solid transparent',
                backgroundColor: active
                  ? 'rgba(245, 158, 11, 0.2)'
                  : 'rgba(255, 255, 255, 0.05)',
                color: active ? '#fde68a' : '#d4d4d8',
              }}
            >
              {era.label}
            </button>
          );
        })}
      </div>

      <div
        style={{
          pointerEvents: 'auto',
          width: isMobile ? '100%' : 395,
          maxWidth: '92vw',
          backgroundColor: 'rgba(15, 15, 20, 0.95)',
          backdropFilter: 'blur(14px)',
          border: isRouteOptimized
            ? '1px solid rgba(16, 185, 129, 0.6)'
            : 0 < tourStops.length
            ? '1px solid rgba(245, 158, 11, 0.5)'
            : '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: 12,
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.72)',
          overflow: 'hidden',
        }}
      >
        <button
          onClick={function () {
            setIsTourTrayOpen(!isTourTrayOpen);
          }}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '11px 14px',
            background: 'transparent',
            border: 'none',
            color: '#f4f4f5',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 16 }}>🚌</span>
            <span>
              {tourStops.length === 0
                ? 'Smart Tour Bus'
                : tourStops.length === 1
                ? '1 Stop Selected'
                : `${tourStops.length} Stops Selected`}
            </span>
            {isRouteOptimized && 0 < tourStops.length && (
              <span
                style={{
                  fontSize: 10,
                  padding: '2px 7px',
                  borderRadius: 6,
                  backgroundColor: 'rgba(16, 185, 129, 0.18)',
                  color: '#34d399',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {smartRouteSummary
                  ? `${formatDurationMinutes(smartRouteSummary.totalDurationMinutes)} • ${totalRouteKm.toFixed(1)} km`
                  : `${totalRouteKm.toFixed(1)} km`}
              </span>
            )}
          </span>
          <span style={{ fontSize: 11, color: '#fbbf24', fontWeight: 600, flexShrink: 0 }}>
            {isTourTrayOpen ? 'Hide Tray ▼' : 'Open Planner ▲'}
          </span>
        </button>

        {isTourTrayOpen && (
          <div
            style={{
              borderTop: '1px solid rgba(255, 255, 255, 0.1)',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              maxHeight: isMobile ? '58vh' : '64vh',
              overflowY: 'auto',
            }}
          >
            {/* TAB SWITCHER */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                backgroundColor: '#18181c',
                padding: 4,
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <button
                onClick={function () {
                  setTourTrayTab('BUILDER');
                }}
                style={{
                  padding: '7px 8px',
                  borderRadius: 6,
                  border: 'none',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  backgroundColor:
                    tourTrayTab === 'BUILDER' ? 'rgba(245, 158, 11, 0.22)' : 'transparent',
                  color: tourTrayTab === 'BUILDER' ? '#fde68a' : '#a1a1aa',
                }}
              >
                ✨ Smart Builder
              </button>
              <button
                onClick={function () {
                  setTourTrayTab('ITINERARY');
                }}
                style={{
                  padding: '7px 8px',
                  borderRadius: 6,
                  border: 'none',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  backgroundColor:
                    tourTrayTab === 'ITINERARY' ? 'rgba(16, 185, 129, 0.22)' : 'transparent',
                  color: tourTrayTab === 'ITINERARY' ? '#6ee7b7' : '#a1a1aa',
                }}
              >
                🗺️ Route ({tourStops.length})
              </button>
            </div>

            {/* TAB 1: SMART ROUTE BUILDER */}
            {tourTrayTab === 'BUILDER' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Spotify Connection / Reconnect Banner */}
                {!isSpotifyConnected ? (
                  <button
                    onClick={handleConnectSpotify}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: 8,
                      border: '1px solid #1db954',
                      backgroundColor: 'rgba(29, 185, 84, 0.14)',
                      color: '#4ade80',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    🎧 Connect Spotify to Import Your Taste & Playlists
                  </button>
                ) : tasteNeedsReconnect ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      padding: '10px 12px',
                      borderRadius: 8,
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.45)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: '#fde68a', lineHeight: 1.4 }}>
                      {tasteError ||
                        'Your current Spotify session lacks read permissions for playlists and top artists.'}
                    </div>
                    <button
                      onClick={handleConnectSpotify}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: 6,
                        border: 'none',
                        backgroundColor: '#f59e0b',
                        color: '#09090b',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      🔄 Reconnect Spotify (Update Permissions)
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 11,
                      padding: '6px 10px',
                      borderRadius: 8,
                      backgroundColor: 'rgba(29, 185, 84, 0.1)',
                      border: '1px solid rgba(29, 185, 84, 0.35)',
                      color: '#86efac',
                    }}
                  >
                    <span>
                      {tasteLoading
                        ? 'Loading Spotify taste...'
                        : `✓ Spotify Synced: ${userPlaylists.length} playlists • ${topArtists.length} top artists`}
                    </span>
                    <button
                      onClick={loadSpotifyTasteProfile}
                      disabled={tasteLoading}
                      title="Refresh Spotify playlists"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#4ade80',
                        cursor: tasteLoading ? 'wait' : 'pointer',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      ↻
                    </button>
                  </div>
                )}

                {/* Taste Source Selector */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: '#a1a1aa',
                    }}
                  >
                    Music Taste Source
                  </label>
                  <select
                    value={tasteSource}
                    onChange={function (e) {
                      setTasteSource(e.target.value);
                    }}
                    style={{
                      width: '100%',
                      backgroundColor: '#18181b',
                      color: '#f4f4f5',
                      border: '1px solid rgba(255,255,255,0.16)',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <option value="TOP_ARTISTS">
                      {0 < topArtists.length
                        ? `Use My Top Artists (${topArtists.length})`
                        : 'Use My Top Artists (Connect Spotify)'}
                    </option>
                    {0 < userPlaylists.length && (
                      <optgroup label="Your Spotify Playlists">
                        {userPlaylists.map(function (pl: SpotifyPlaylistSummary) {
                          return (
                            <option key={pl.id} value={`PLAYLIST:${pl.id}`}>
                              {`${pl.name} (${pl.trackCount} tracks)`}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                    <option value="MAP_FILTER">Current Map Artist Filter Only</option>
                  </select>
                </div>

                {/* Starting Location Selector */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: '#a1a1aa',
                    }}
                  >
                    Starting Location
                  </label>
                  <select
                    value={startLocationMode}
                    onChange={function (e) {
                      setStartLocationMode(e.target.value);
                    }}
                    style={{
                      width: '100%',
                      backgroundColor: '#18181b',
                      color: '#f4f4f5',
                      border: '1px solid rgba(255,255,255,0.16)',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <option value="AUTO_BEST_HUB">Auto-Pick Best Hub for My Taste</option>
                    <option value="MY_GPS">Use My Current GPS Location</option>
                    <optgroup label="City Hubs">
                      {CITY_HUB_PRESETS.map(function (hub: CityHubPreset) {
                        return (
                          <option key={hub.id} value={hub.id}>
                            {hub.label}
                          </option>
                        );
                      })}
                    </optgroup>
                    <optgroup label="Start at an Existing Pin">
                      {sortedPinsForStartSelect.map(function (p: NormalizedPin) {
                        return (
                          <option key={`start-pin-${p.id}`} value={`PIN:${p.id}`}>
                            {`${p.title} (${p.artist})`}
                          </option>
                        );
                      })}
                    </optgroup>
                  </select>
                </div>

                {/* Time Budget Pills */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <label
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: '#a1a1aa',
                    }}
                  >
                    Time Budget (Includes 25m per Stop)
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                    {TIME_BUDGET_PRESETS.map(function (preset: TimeBudgetPreset) {
                      const active = timeBudgetMinutes === preset.minutes;
                      return (
                        <button
                          key={preset.minutes}
                          onClick={function () {
                            setTimeBudgetMinutes(preset.minutes);
                          }}
                          title={preset.fullLabel}
                          style={{
                            padding: '7px 4px',
                            borderRadius: 7,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: active
                              ? '1px solid #f59e0b'
                              : '1px solid rgba(255,255,255,0.1)',
                            backgroundColor: active
                              ? 'rgba(245, 158, 11, 0.22)'
                              : '#18181b',
                            color: active ? '#fde68a' : '#d4d4d8',
                          }}
                        >
                          {preset.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Travel Mode Toggle */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <label
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: '#a1a1aa',
                    }}
                  >
                    Travel Mode
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      onClick={function () {
                        setTravelMode('WALKING');
                      }}
                      style={{
                        padding: '7px 8px',
                        borderRadius: 7,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border:
                          travelMode === 'WALKING'
                            ? '1px solid #3b82f6'
                            : '1px solid rgba(255,255,255,0.1)',
                        backgroundColor:
                          travelMode === 'WALKING' ? 'rgba(59, 130, 246, 0.22)' : '#18181b',
                        color: travelMode === 'WALKING' ? '#bfdbfe' : '#a1a1aa',
                      }}
                    >
                      🚶 Walking (~4.5 km/h)
                    </button>
                    <button
                      onClick={function () {
                        setTravelMode('DRIVING');
                      }}
                      style={{
                        padding: '7px 8px',
                        borderRadius: 7,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border:
                          travelMode === 'DRIVING'
                            ? '1px solid #10b981'
                            : '1px solid rgba(255,255,255,0.1)',
                        backgroundColor:
                          travelMode === 'DRIVING' ? 'rgba(16, 185, 129, 0.22)' : '#18181b',
                        color: travelMode === 'DRIVING' ? '#a7f3d0' : '#a1a1aa',
                      }}
                    >
                      🚗 Driving / Transit
                    </button>
                  </div>
                </div>

                {tasteError && !tasteNeedsReconnect && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      backgroundColor: 'rgba(239, 68, 68, 0.14)',
                      border: '1px solid rgba(239, 68, 68, 0.4)',
                      color: '#fca5a5',
                      fontSize: 11,
                      lineHeight: 1.4,
                    }}
                  >
                    ⚠️ {tasteError}
                  </div>
                )}

                <button
                  onClick={handleBuildSmartRoute}
                  disabled={isBuildingSmartRoute || loading}
                  style={{
                    width: '100%',
                    padding: '11px 12px',
                    borderRadius: 8,
                    border: 'none',
                    backgroundColor: isBuildingSmartRoute ? '#27272a' : '#f59e0b',
                    color: isBuildingSmartRoute ? '#a1a1aa' : '#09090b',
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: isBuildingSmartRoute ? 'not-allowed' : 'pointer',
                    boxShadow: isBuildingSmartRoute
                      ? 'none'
                      : '0 4px 14px rgba(245, 158, 11, 0.35)',
                  }}
                >
                  {isBuildingSmartRoute
                    ? smartBuilderStatus || 'Building Smart Route...'
                    : '✨ Build My Route'}
                </button>
              </div>
            )}

            {/* TAB 2: ITINERARY, SUGGESTIONS & EXPORTS */}
            {tourTrayTab === 'ITINERARY' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: isRouteOptimized ? '#34d399' : '#a1a1aa',
                    }}
                  >
                    {isRouteOptimized
                      ? '✓ Personalized Route Ready'
                      : 'Tour Bus Itinerary'}
                  </span>
                  {0 < tourStops.length && (
                    <button
                      onClick={handleClearTourStops}
                      style={{
                        background: 'rgba(239, 68, 68, 0.15)',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        color: '#f87171',
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 6,
                        cursor: 'pointer',
                      }}
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {/* Route Duration / Distance Summary Banner */}
                {smartRouteSummary && 0 < tourStops.length && (
                  <div
                    style={{
                      padding: '9px 11px',
                      borderRadius: 8,
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#6ee7b7' }}>
                      {smartRouteSummary.budgetMinutes > 0
                        ? `${formatDurationMinutes(
                            smartRouteSummary.totalDurationMinutes
                          )} of ${formatDurationMinutes(
                            smartRouteSummary.budgetMinutes
                          )} budget`
                        : `${formatDurationMinutes(
                            smartRouteSummary.totalDurationMinutes
                          )} estimated total`}{' '}
                      • {smartRouteSummary.totalDistanceKm.toFixed(1)} km
                    </div>
                    <div style={{ fontSize: 10, color: '#a7f3d0', lineHeight: 1.4 }}>
                      {`${smartRouteSummary.travelMode === 'WALKING' ? 'Walking' : 'Driving'} ${formatDurationMinutes(
                        smartRouteSummary.totalTravelMinutes
                      )} + Stops ${formatDurationMinutes(smartRouteSummary.totalDwellMinutes)}`}
                      <br />
                      {`Start: ${smartRouteSummary.startLabel} • ${smartRouteSummary.sourceLabel}`}
                    </div>
                  </div>
                )}

                {smartRouteSummary && smartRouteSummary.noticeMessage && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.4)',
                      color: '#fde68a',
                      fontSize: 11,
                      lineHeight: 1.4,
                    }}
                  >
                    ℹ️ {smartRouteSummary.noticeMessage}
                  </div>
                )}

                {tourStops.length === 0 ? (
                  <div
                    style={{
                      fontSize: 12,
                      color: '#71717a',
                      padding: '8px 0',
                      lineHeight: 1.5,
                    }}
                  >
                    Use the <strong style={{ color: '#fde68a' }}>Smart Builder</strong> tab to
                    auto-generate a route from your Spotify taste, or click pins on the map and
                    tap <strong style={{ color: '#e4e4e7' }}>➕ Add to Tour Bus</strong>.
                  </div>
                ) : (
                  <div
                    style={{
                      maxHeight: 205,
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    {tourStops.map(function (stop, index) {
                      const meta = smartStopMetaById[String(stop.id)];
                      const badgeStyle = getMatchBadgeStyle(meta ? meta.matchTag : 'MANUAL');

                      return (
                        <div
                          key={stop.id}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: 8,
                            backgroundColor: '#18181c',
                            border: isRouteOptimized
                              ? '1px solid rgba(245, 158, 11, 0.28)'
                              : '1px solid rgba(255, 255, 255, 0.08)',
                            borderRadius: 8,
                            padding: '8px 10px',
                          }}
                        >
                          <div
                            onClick={function () {
                              setSelectedPin(stop);
                              if (mapRef.current) {
                                mapRef.current.flyTo({
                                  center: [stop.lng, stop.lat],
                                  zoom: 14.5,
                                  duration: 900,
                                });
                              }
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 8,
                              minWidth: 0,
                              flex: 1,
                              cursor: 'pointer',
                            }}
                          >
                            <span
                              style={{
                                width: 21,
                                height: 21,
                                marginTop: 2,
                                borderRadius: '50%',
                                backgroundColor: isRouteOptimized ? '#10b981' : '#f59e0b',
                                color: '#09090b',
                                fontSize: 11,
                                fontWeight: 800,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {index + 1}
                            </span>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: '#f4f4f5',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {stop.title}
                              </div>
                              <div style={{ fontSize: 10, color: '#a1a1aa', marginTop: 1 }}>
                                {`${stop.artist}${
                                  stop.songOrAlbum ? ` • ${stop.songOrAlbum}` : ''
                                }`}
                              </div>
                              {meta && (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    gap: 5,
                                    marginTop: 5,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: 9,
                                      fontWeight: 700,
                                      padding: '2px 6px',
                                      borderRadius: 999,
                                      backgroundColor: badgeStyle.bg,
                                      border: `1px solid ${badgeStyle.border}`,
                                      color: badgeStyle.color,
                                    }}
                                  >
                                    {meta.matchLabel}
                                  </span>
                                  <span style={{ fontSize: 9, color: '#71717a' }}>
                                    {0 < meta.legDistanceKm
                                      ? `${meta.legDistanceKm.toFixed(1)} km (${meta.legTravelMinutes}m) + ${meta.dwellMinutes}m stop`
                                      : `Start • ${meta.dwellMinutes}m stop`}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            onClick={function () {
                              handleRemoveTourStop(stop.id);
                            }}
                            title="Remove stop"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#71717a',
                              cursor: 'pointer',
                              fontSize: 13,
                              padding: '2px 4px',
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Route Action Buttons */}
                {isRouteOptimized && canOptimizeRoute ? (
                  <button
                    onClick={handleExportDirections}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: 'none',
                      backgroundColor: '#10b981',
                      color: '#052e16',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                      textAlign: 'center',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                    }}
                  >
                    🗺️ Export Directions to Google Maps ↗
                  </button>
                ) : (
                  <button
                    onClick={handleOptimizeRoute}
                    disabled={!canOptimizeRoute}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: canOptimizeRoute
                        ? 'none'
                        : '1px solid rgba(255, 255, 255, 0.1)',
                      backgroundColor: canOptimizeRoute ? '#f59e0b' : '#27272a',
                      color: canOptimizeRoute ? '#09090b' : '#71717a',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: canOptimizeRoute ? 'pointer' : 'not-allowed',
                      textAlign: 'center',
                    }}
                  >
                    {canOptimizeRoute
                      ? '✨ Generate Optimized Route'
                      : '✨ Add 2+ Stops to Optimize Route'}
                  </button>
                )}

                {/* Suggested Artists Based on Taste */}
                {0 < suggestedArtists.length && (
                  <div
                    style={{
                      paddingTop: 8,
                      borderTop: '1px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: '#d8b4fe',
                      }}
                    >
                      Artists Suggested Based on Your Taste
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {suggestedArtists.map(function (rec: RecommendedArtistSummary) {
                        return (
                          <button
                            key={rec.artist}
                            onClick={function () {
                              handleSelectSuggestedArtist(rec.artist);
                            }}
                            title={`Filter map to ${rec.artist}`}
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: '4px 8px',
                              borderRadius: 999,
                              cursor: 'pointer',
                              border:
                                rec.reason === 'Your Taste'
                                  ? '1px solid rgba(245, 158, 11, 0.45)'
                                  : '1px solid rgba(168, 85, 247, 0.45)',
                              backgroundColor:
                                rec.reason === 'Your Taste'
                                  ? 'rgba(245, 158, 11, 0.14)'
                                  : 'rgba(168, 85, 247, 0.14)',
                              color: rec.reason === 'Your Taste' ? '#fde68a' : '#e9d5ff',
                            }}
                          >
                            {`${rec.artist} (${rec.pinCount})`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Top Spotify Artists Not Yet in Supabase (Scrape Next) */}
                {0 < missingFromMapArtists.length && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      backgroundColor: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      fontSize: 10,
                      lineHeight: 1.45,
                      color: '#a1a1aa',
                    }}
                  >
                    <strong style={{ color: '#e4e4e7' }}>
                      Missing from VerseMap (scrape next in extractor.py):
                    </strong>{' '}
                    {missingFromMapArtists.join(', ')}
                  </div>
                )}

                {/* SPOTIFY MAP-TO-PLAYLIST EXPORT SECTION */}
                <div
                  style={{
                    marginTop: 2,
                    paddingTop: 10,
                    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  {!isSpotifyConnected ? (
                    <button
                      onClick={handleConnectSpotify}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid #1db954',
                        backgroundColor: 'rgba(29, 185, 84, 0.14)',
                        color: '#1ed760',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                        textAlign: 'center',
                      }}
                    >
                      🎧 Connect Spotify to Export Playlist
                    </button>
                  ) : (
                    <button
                      onClick={function () {
                        handleExportSpotifyPlaylist(tourStops);
                      }}
                      disabled={!canExportSpotify}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: canExportSpotify
                          ? 'none'
                          : '1px solid rgba(255, 255, 255, 0.1)',
                        backgroundColor: canExportSpotify ? '#1db954' : '#27272a',
                        color: canExportSpotify ? '#052e16' : '#71717a',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: canExportSpotify ? 'pointer' : 'not-allowed',
                        textAlign: 'center',
                        boxShadow: canExportSpotify
                          ? '0 4px 14px rgba(29, 185, 84, 0.35)'
                          : 'none',
                      }}
                    >
                      {isExportingPlaylist
                        ? 'Building Spotify Playlist...'
                        : 0 < tourStops.length
                        ? '🎵 Export Playlist to Spotify'
                        : '🎵 Add 1+ Stops to Export to Spotify'}
                    </button>
                  )}

                  {spotifyStatusError && (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        backgroundColor: 'rgba(239, 68, 68, 0.15)',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        color: '#fca5a5',
                        fontSize: 11,
                        lineHeight: 1.4,
                      }}
                    >
                      ⚠️ {spotifyStatusError}
                    </div>
                  )}

                  {exportedPlaylistUrl && (
                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        backgroundColor: 'rgba(29, 185, 84, 0.14)',
                        border: '1px solid #1db954',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      <div style={{ fontSize: 11, color: '#bbf7d0', fontWeight: 600 }}>
                        ✓ {exportedPlaylistMeta || 'Spotify Playlist Created!'}
                      </div>
                      <a
                        href={exportedPlaylistUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: 12,
                          fontWeight: 800,
                          color: '#1ed760',
                          textDecoration: 'none',
                        }}
                      >
                        Open Playlist in Spotify ↗
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
