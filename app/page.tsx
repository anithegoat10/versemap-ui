'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import MapCanvas from '../components/MapCanvas';
import PinDrawer from '../components/PinDrawer';
import TopBar from '../components/TopBar';
import TourBusTray from '../components/TourBusTray';
import {
  SUPPLEMENTAL_VERIFIED_PINS,
  fetchItunesFallback,
  normalizeDatabaseRow,
  resolvePinLore,
  resolvePinTrack,
} from '../lib/pinData';
import { ERA_PRESETS, TOUR_STORAGE_KEY } from '../lib/types';
import type { NormalizedPin, SmartRouteSummary } from '../lib/types';
import { supabase } from '../utils/supabase';

export default function VerseMapPage() {
  const mapRef = useRef(null as MapRef | null);

  const [pins, setPins] = useState([] as NormalizedPin[]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null as string | null);

  const [selectedArtist, setSelectedArtist] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedEra, setSelectedEra] = useState('ALL');
  const [placeSearch, setPlaceSearch] = useState('');

  const [brokenImageIds, setBrokenImageIds] = useState({} as Record<string, boolean>);
  const [selectedPin, setSelectedPin] = useState(null as NormalizedPin | null);

  const [windowWidth, setWindowWidth] = useState(1200);

  const [tourStops, setTourStops] = useState([] as NormalizedPin[]);
  const [isTourTrayOpen, setIsTourTrayOpen] = useState(false);
  const [isRouteOptimized, setIsRouteOptimized] = useState(false);
  const [tourTrayTab, setTourTrayTab] = useState('BUILDER' as 'BUILDER' | 'ITINERARY');

  // Shared with the tray: adding or removing a stop from the drawer resets these.
  const [exportedPlaylistUrl, setExportedPlaylistUrl] = useState(null as string | null);
  const [exportedPlaylistMeta, setExportedPlaylistMeta] = useState(null as string | null);
  const [spotifyStatusError, setSpotifyStatusError] = useState(null as string | null);
  const [smartRouteSummary, setSmartRouteSummary] = useState(
    null as SmartRouteSummary | null
  );

  useEffect(function () {
    function handleResize() {
      setWindowWidth(window.innerWidth);
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    return function () {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const isMobile = windowWidth < 768;

  useEffect(function () {
    async function fetchPins() {
      setLoading(true);
      const { data, error } = await supabase.from('pins').select('*');

      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
        return;
      }

      const seenTitles = new Set<string>();
      const dbPins: NormalizedPin[] = (data || [])
        .map(function (row: any, idx: number) {
          return normalizeDatabaseRow(row, idx);
        })
        .filter(function (p: NormalizedPin) {
          if (Number.isNaN(p.lat) || Number.isNaN(p.lng) || p.lat === 0 || p.lng === 0)
            return false;
          if (/bourbon street/i.test(p.title)) return false;
          if (/jones st/i.test(p.title) && !/freewheelin/i.test(p.title)) return false;
          const key = `${p.artist.toLowerCase()}::${p.title.toLowerCase()}`;
          if (seenTitles.has(key)) return false;
          seenTitles.add(key);
          return true;
        });

      const mergedPins = [...dbPins];
      const missingPins: NormalizedPin[] = [];

      for (const sup of SUPPLEMENTAL_VERIFIED_PINS) {
        const alreadyExists = mergedPins.some(function (existing) {
          return Math.abs(existing.lat - sup.lat) < 0.002;
        });
        if (!alreadyExists) missingPins.push(sup);
      }

      const hydratedSupplemental = await Promise.all(
        missingPins.map(async function (sup) {
          const resolved = resolvePinTrack(sup);
          let finalImage = sup.image_url || resolved.defaultImageUrl || null;
          let finalAudio = sup.audio_preview_url || null;

          if (!finalImage || !finalAudio) {
            const itunesData = await fetchItunesFallback(resolved.artist, resolved.song);
            if (!finalImage) finalImage = itunesData.img;
            if (!finalAudio) finalAudio = itunesData.audio;
          }

          return {
            ...sup,
            songOrAlbum: resolved.song,
            lyricOrContext: resolvePinLore(sup),
            image_url: finalImage,
            audio_preview_url: finalAudio,
            exactVerseTimestamp: resolved.exactVerseTimestamp,
            exactVerseSeconds: resolved.exactVerseSeconds,
            previewSeekSeconds: resolved.previewSeekSeconds,
            wikiSlug: resolved.wikiSlug ?? sup.wikiSlug,
          };
        })
      );

      mergedPins.push(...hydratedSupplemental);
      setPins(mergedPins);

      // Restore Tour Bus stops if returning from Spotify OAuth redirect
      try {
        const savedRaw = window.sessionStorage.getItem(TOUR_STORAGE_KEY);
        if (savedRaw) {
          const savedIds = JSON.parse(savedRaw);
          if (Array.isArray(savedIds) && 0 < savedIds.length) {
            const restoredStops: NormalizedPin[] = [];
            for (let i = 0; i < savedIds.length; i = i + 1) {
              const targetId = String(savedIds[i]);
              const match = mergedPins.find(function (p) {
                return String(p.id) === targetId;
              });
              if (match) {
                restoredStops.push(match);
              }
            }
            if (0 < restoredStops.length) {
              setTourStops(restoredStops);
              setIsTourTrayOpen(true);
            }
          }
          window.sessionStorage.removeItem(TOUR_STORAGE_KEY);
        }
      } catch (e) {
        // Ignore sessionStorage read errors
      }

      setLoading(false);
    }

    fetchPins();
  }, []);

  useEffect(function () {
    const channel = supabase
      .channel('custom-all-channel')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'pins' },
        function (payload: any) {
          if (!payload || !payload.new) return;
          const insertedPin = normalizeDatabaseRow(payload.new, Date.now());
          if (
            Number.isNaN(insertedPin.lat) ||
            Number.isNaN(insertedPin.lng) ||
            insertedPin.lat === 0 ||
            insertedPin.lng === 0
          ) {
            return;
          }
          setPins(function (prevPins) {
            const exists = prevPins.some(function (existing) {
              return String(existing.id) === String(insertedPin.id);
            });
            if (exists) return prevPins;
            return [...prevPins, insertedPin];
          });
        }
      )
      .subscribe();

    return function () {
      supabase.removeChannel(channel);
    };
  }, []);

  const flyToFrameStops = function (stops: NormalizedPin[]) {
    if (!mapRef.current || stops.length === 0) return;

    if (stops.length === 1) {
      mapRef.current.flyTo({
        center: [stops[0].lng, stops[0].lat],
        zoom: 13.8,
        duration: 1200,
        essential: true,
      });
      return;
    }

    let minLat = stops[0].lat;
    let maxLat = stops[0].lat;
    let minLng = stops[0].lng;
    let maxLng = stops[0].lng;

    for (let i = 1; i < stops.length; i = i + 1) {
      const s = stops[i];
      if (s.lat < minLat) minLat = s.lat;
      if (maxLat < s.lat) maxLat = s.lat;
      if (s.lng < minLng) minLng = s.lng;
      if (maxLng < s.lng) maxLng = s.lng;
    }

    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;
    const maxSpan = Math.max(maxLat - minLat, maxLng - minLng);

    let targetZoom = 13.5;
    if (25 < maxSpan) targetZoom = 2.6;
    else if (10 < maxSpan) targetZoom = 4.0;
    else if (4 < maxSpan) targetZoom = 5.5;
    else if (1 < maxSpan) targetZoom = 8.4;
    else if (0.15 < maxSpan) targetZoom = 11.1;

    mapRef.current.flyTo({
      center: [centerLng, centerLat],
      zoom: targetZoom,
      duration: 1400,
      essential: true,
    });
  };

  const artistOptions: string[] = useMemo(
    function () {
      const set = new Set<string>();
      pins.forEach(function (p) {
        if (p.artist) set.add(p.artist);
      });
      return ['ALL', ...(Array.from(set) as string[]).sort()];
    },
    [pins]
  );

  const filteredPins: NormalizedPin[] = useMemo(
    function () {
      const normalizedPlaceQuery = placeSearch.trim().toLowerCase();

      return pins.filter(function (pin) {
        if (selectedArtist !== 'ALL' && pin.artist !== selectedArtist) return false;
        if (selectedCategory !== 'ALL' && pin.category !== selectedCategory) return false;

        if (normalizedPlaceQuery !== '') {
          const searchablePlaceText =
            `${pin.title} ${pin.rawQuery} ${pin.lyricOrContext} ${pin.songOrAlbum} ${pin.sceneTags.join(' ')}`.toLowerCase();
          if (!searchablePlaceText.includes(normalizedPlaceQuery)) {
            return false;
          }
        }

        if (selectedEra === 'GREENWICH_VILLAGE') {
          const isNYC = 40.5 < pin.lat && pin.lat < 42.2 && -74.5 < pin.lng && pin.lng < -73.7;
          const isDylan = pin.artist.toLowerCase().includes('dylan');
          const hasTag = pin.sceneTags.some(function (t) {
            return t.toLowerCase().includes('greenwich');
          });
          return isNYC || isDylan || hasTag;
        }

        if (selectedEra === 'LAUREL_CANYON') {
          const isSoCal = 33.5 < pin.lat && pin.lat < 35.5 && -119.0 < pin.lng && pin.lng < -110.0;
          const isEagles = pin.artist.toLowerCase().includes('eagles');
          const hasTag = pin.sceneTags.some(function (t) {
            return t.toLowerCase().includes('laurel');
          });
          return isSoCal || isEagles || hasTag;
        }

        if (selectedEra === 'SWINGING_LONDON') {
          const isUK = 51.0 < pin.lat && pin.lat < 53.6 && -4.5 < pin.lng && pin.lng < 0.5;
          const hasTag = pin.sceneTags.some(function (t) {
            return t.toLowerCase().includes('london');
          });
          return isUK || hasTag;
        }

        return true;
      });
    },
    [pins, selectedArtist, selectedCategory, selectedEra, placeSearch]
  );

  const handleFlyToPlaceResults = function () {
    if (!mapRef.current || filteredPins.length === 0) return;

    if (filteredPins.length === 1) {
      const single = filteredPins[0];
      setSelectedPin(single);
      mapRef.current.flyTo({
        center: [single.lng, single.lat],
        zoom: 14,
        duration: 1200,
        essential: true,
      });
      return;
    }

    flyToFrameStops(filteredPins);
  };

  const isPinInTour = function (pinId: string | number) {
    return tourStops.some(function (stop) {
      return String(stop.id) === String(pinId);
    });
  };

  const resetSpotifyExportFeedback = function () {
    setExportedPlaylistUrl(null);
    setExportedPlaylistMeta(null);
    setSpotifyStatusError(null);
  };

  const handleToggleTourStop = function (pin: NormalizedPin) {
    const exists = isPinInTour(pin.id);
    setIsRouteOptimized(false);
    setSmartRouteSummary(null);
    resetSpotifyExportFeedback();
    if (exists) {
      setTourStops(
        tourStops.filter(function (stop) {
          return String(stop.id) !== String(pin.id);
        })
      );
    } else {
      setTourStops([...tourStops, pin]);
      setIsTourTrayOpen(true);
      setTourTrayTab('ITINERARY');
    }
  };

  const handleSelectSuggestedArtist = function (artistName: string) {
    setSelectedArtist(artistName);
    const artistPins = pins.filter(function (p: NormalizedPin) {
      return p.artist === artistName;
    });
    if (0 < artistPins.length) {
      flyToFrameStops(artistPins);
    }
  };

  const handleEraChange = function (eraId: string) {
    setSelectedEra(eraId);
    setSelectedPin(null);
    const preset = ERA_PRESETS.find(function (e) {
      return e.id === eraId;
    });
    if (preset && mapRef.current) {
      mapRef.current.flyTo({
        center: [preset.center.lng, preset.center.lat],
        zoom: preset.center.zoom,
        duration: 1800,
        essential: true,
      });
    }
  };

  const isSelectedPinInTour = selectedPin ? isPinInTour(selectedPin.id) : false;

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: '#09090b',
        color: '#f4f4f5',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <TopBar
        isMobile={isMobile}
        isDrawerOpen={selectedPin !== null}
        loading={loading}
        filteredCount={filteredPins.length}
        totalCount={pins.length}
        placeSearch={placeSearch}
        setPlaceSearch={setPlaceSearch}
        handleFlyToPlaceResults={handleFlyToPlaceResults}
        artistOptions={artistOptions}
        selectedArtist={selectedArtist}
        setSelectedArtist={setSelectedArtist}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
      />

      <TourBusTray
        mapRef={mapRef}
        isMobile={isMobile}
        loading={loading}
        pins={pins}
        selectedArtist={selectedArtist}
        selectedEra={selectedEra}
        handleEraChange={handleEraChange}
        setSelectedPin={setSelectedPin}
        tourStops={tourStops}
        setTourStops={setTourStops}
        isRouteOptimized={isRouteOptimized}
        setIsRouteOptimized={setIsRouteOptimized}
        isTourTrayOpen={isTourTrayOpen}
        setIsTourTrayOpen={setIsTourTrayOpen}
        tourTrayTab={tourTrayTab}
        setTourTrayTab={setTourTrayTab}
        smartRouteSummary={smartRouteSummary}
        setSmartRouteSummary={setSmartRouteSummary}
        exportedPlaylistUrl={exportedPlaylistUrl}
        setExportedPlaylistUrl={setExportedPlaylistUrl}
        exportedPlaylistMeta={exportedPlaylistMeta}
        setExportedPlaylistMeta={setExportedPlaylistMeta}
        spotifyStatusError={spotifyStatusError}
        setSpotifyStatusError={setSpotifyStatusError}
        resetSpotifyExportFeedback={resetSpotifyExportFeedback}
        flyToFrameStops={flyToFrameStops}
        handleSelectSuggestedArtist={handleSelectSuggestedArtist}
      />

      {errorMsg && (
        <div
          style={{
            position: 'absolute',
            top: 90,
            left: 16,
            zIndex: 20,
            backgroundColor: '#7f1d1d',
            color: '#fecaca',
            padding: '10px 16px',
            borderRadius: 8,
            fontSize: 13,
          }}
        >
          Supabase Error: {errorMsg}
        </div>
      )}

      <MapCanvas
        mapRef={mapRef}
        filteredPins={filteredPins}
        tourStops={tourStops}
        isRouteOptimized={isRouteOptimized}
        selectedPin={selectedPin}
        setSelectedPin={setSelectedPin}
        brokenImageIds={brokenImageIds}
        setBrokenImageIds={setBrokenImageIds}
      />

      <PinDrawer
        isMobile={isMobile}
        selectedPin={selectedPin}
        setSelectedPin={setSelectedPin}
        brokenImageIds={brokenImageIds}
        setBrokenImageIds={setBrokenImageIds}
        isSelectedPinInTour={isSelectedPinInTour}
        handleToggleTourStop={handleToggleTourStop}
      />
    </div>
  );
}
