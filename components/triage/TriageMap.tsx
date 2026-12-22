'use client';

import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef, useState } from 'react';
import MapboxMap, { Marker, NavigationControl } from 'react-map-gl/mapbox';
import type { MapRef } from 'react-map-gl/mapbox';
import type { Place } from './triage';

/** Close enough to read the streets, far enough to see which part of town it is. */
const ZOOM = 14;
const WORLD = { longitude: -30, latitude: 35, zoom: 0.8 };

interface TriageMapProps {
  pinId: number;
  title: string;
  /** Null when there is no position yet. A click on the map sets one. */
  place: Place | null;
  onPlace: (place: Place) => void;
}

export default function TriageMap({ pinId, title, place, onPlace }: TriageMapProps) {
  const mapRef = useRef<MapRef>(null);
  const shownPin = useRef(pinId);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const { lat, lng } = place ?? {};

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const isNewPin = shownPin.current !== pinId;
    shownPin.current = pinId;
    if (lat === undefined || lng === undefined) {
      if (isNewPin) map.jumpTo({ center: [WORLD.longitude, WORLD.latitude], zoom: WORLD.zoom });
    } else if (isNewPin || !map.getBounds()?.contains([lng, lat])) {
      map.jumpTo({ center: [lng, lat], zoom: ZOOM });
    }
  }, [pinId, lat, lng]);

  if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) return <Message>NEXT_PUBLIC_MAPBOX_TOKEN is not set.</Message>;
  if (error) return <Message>{error}</Message>;

  const round = (degrees: number) => Number(degrees.toFixed(6));
  return (
    <div role="region" aria-label={`Map with the pin for ${title}`} className="size-full">
      <MapboxMap
        ref={mapRef}
        initialViewState={place ? { longitude: place.lng, latitude: place.lat, zoom: ZOOM } : WORLD}
        mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
        mapStyle="mapbox://styles/mapbox/light-v11"
        projection="mercator"
        cooperativeGestures
        dragRotate={false}
        cursor={place ? 'grab' : 'crosshair'}
        onLoad={() => setIsReady(true)}
        onError={(event) => {
          if (!isReady) setError(`The map could not load: ${event.error.message}. Reload the page to try again.`);
        }}
        onClick={({ lngLat }) => {
          if (!place) onPlace({ lat: round(lngLat.lat), lng: round(lngLat.lng) });
        }}
      >
        <NavigationControl position="top-right" showCompass={false} />
        {place && (
          <Marker
            longitude={place.lng}
            latitude={place.lat}
            color="#174a9c"
            draggable
            onDragEnd={({ lngLat }) => onPlace({ lat: round(lngLat.lat), lng: round(lngLat.lng) })}
          />
        )}
      </MapboxMap>
    </div>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="grid size-full place-items-center p-6 text-center leading-6 text-muted">
      {children}
    </p>
  );
}
