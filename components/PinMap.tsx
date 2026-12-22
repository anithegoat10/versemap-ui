'use client';

import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MapboxInstance } from 'mapbox-gl';
import MapboxMap, { Layer, Marker, NavigationControl, Source } from 'react-map-gl/mapbox';
import type { LayerProps, MapMouseEvent, MapRef } from 'react-map-gl/mapbox';
import { separateMarkers } from '../lib/mapLayout';
import type { NormalizedPin, RouteLeg } from '../lib/types';
import PinPicture from './PinPicture';

const PLAQUE = '#174a9c';
const MUTED_PIN = '#7f91ad';
const LAND = '#f7f8fa';
const PARK = '#e3ebe2';
const WATER = '#b9cfe9';

/** The parts of a clicked map feature used here. Mapbox types it through a package it does not install. */
interface MapHit {
  layer?: { id: string };
  properties?: { pinId?: string; cluster_id?: number };
  geometry: { coordinates: [lng: number, lat: number] };
}

function getHit(event: MapMouseEvent): MapHit | undefined {
  return event.features?.[0] as unknown as MapHit | undefined;
}

const CLUSTER_MAX_ZOOM = 14;
const CLUSTER_RADIUS_PX = 42;
/** More room on the right, where the zoom buttons sit. Clusters reach 30px past their centre. */
const FIT = { padding: { top: 64, bottom: 64, left: 56, right: 88 }, maxZoom: 14.5 };

// Unpicked pins stay quiet so that the one you point at stands out.
const CLUSTERS: LayerProps = {
  id: 'clusters',
  type: 'circle',
  filter: ['has', 'point_count'],
  paint: {
    'circle-color': '#ffffff',
    'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 50, 28],
    'circle-stroke-width': 2,
    'circle-stroke-color': MUTED_PIN,
  },
};
const CLUSTER_COUNT: LayerProps = {
  id: 'cluster-count',
  type: 'symbol',
  filter: ['has', 'point_count'],
  layout: {
    'text-field': '{point_count_abbreviated}',
    'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
    'text-size': 14,
    'text-allow-overlap': true,
  },
  paint: { 'text-color': '#17202e' },
};
const DOTS: LayerProps = {
  id: 'dots',
  type: 'circle',
  filter: ['!', ['has', 'point_count']],
  paint: {
    'circle-color': MUTED_PIN,
    'circle-radius': 9,
    'circle-stroke-width': 3,
    'circle-stroke-color': '#ffffff',
  },
};
/** Invisible, and large enough to tap. */
const DOT_TARGETS: LayerProps = {
  id: 'dot-targets',
  type: 'circle',
  filter: ['!', ['has', 'point_count']],
  paint: { 'circle-radius': 22, 'circle-opacity': 0 },
};
/** In Walk Mode the leg you are on is strong and the rest step back. Dashes mean the line ignores the streets. */
function styleRoute(activeLeg: number | null, isStraight: boolean): { casing: LayerProps; line: LayerProps } {
  const isActive = ['==', ['get', 'leg'], activeLeg ?? -1];
  const pick = (active: number, other: number, all: number) =>
    activeLeg === null ? all : (['case', isActive, active, other] as unknown as number);
  const layout = {
    'line-cap': 'round' as const,
    'line-join': 'round' as const,
    'line-sort-key': pick(1, 0, 0),
  };
  return {
    casing: {
      id: 'route-casing',
      type: 'line',
      layout,
      paint: { 'line-color': '#ffffff', 'line-width': pick(10, 6, 7) },
    },
    line: {
      id: 'route-line',
      type: 'line',
      layout,
      paint: {
        'line-color': PLAQUE,
        'line-width': pick(5, 3, 3),
        'line-opacity': pick(1, 0.35, 1),
        ...(isStraight ? { 'line-dasharray': [1, 2] } : {}),
      },
    },
  };
}

/** Marks the exact spot of a stop whose number had to move aside. */
const ROUTE_STOPS: LayerProps = {
  id: 'route-stops',
  type: 'circle',
  paint: { 'circle-radius': 4, 'circle-color': PLAQUE, 'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' },
};

/** Mapbox Light with blue water, faint parks and quiet roads. */
function paintMap(map: MapboxInstance) {
  for (const layer of map.getStyle().layers ?? []) {
    const { id } = layer;
    if (id === 'poi-label' || id === 'airport-label') map.setLayoutProperty(id, 'visibility', 'none');
    else if (layer.type === 'background') map.setPaintProperty(id, 'background-color', LAND);
    else if (id === 'landuse') {
      map.setPaintProperty(id, 'fill-color', [
        'match',
        ['get', 'class'],
        ['park', 'grass', 'pitch', 'cemetery', 'wood', 'scrub', 'golf_course'],
        PARK,
        LAND,
      ]);
      map.setPaintProperty(id, 'fill-opacity', 1);
    } else if (id === 'national-park') map.setPaintProperty(id, 'fill-color', PARK);
    else if (id === 'water') map.setPaintProperty(id, 'fill-color', WATER);
    else if (id === 'waterway') map.setPaintProperty(id, 'line-color', WATER);
    else if (id === 'building') map.setPaintProperty(id, 'fill-color', '#eceef0');
    else if (layer.type === 'line' && /^(road|bridge|tunnel)-/.test(id)) {
      map.setPaintProperty(id, 'line-color', /case/.test(id) ? '#dfe3e7' : /rail/.test(id) ? '#d8dde2' : '#dde2e8');
    } else if (layer.type === 'symbol' && layer.layout?.['text-field']) {
      map.setPaintProperty(id, 'text-color', /water/.test(id) ? '#2f5c94' : '#4a5563');
      map.setPaintProperty(id, 'text-halo-color', LAND);
    }
  }
}

/** Fans out pins that share a doorstep, so that each one can still be picked. */
function spreadPins(pins: NormalizedPin[]): { pin: NormalizedPin; lng: number; lat: number }[] {
  const sameSpotDegrees = 0.00055;
  const offsetDegrees = 0.00026;
  // Pins in rows of latitude, so that each one is compared with its neighbours and not with every pin.
  const rows = new Map<number, NormalizedPin[]>();
  const rowOf = (pin: NormalizedPin) => Math.floor(pin.lat / sameSpotDegrees);
  for (const pin of pins) rows.set(rowOf(pin), [...(rows.get(rowOf(pin)) ?? []), pin]);
  return pins.map((pin) => {
    const near = [-1, 0, 1].flatMap((step) => rows.get(rowOf(pin) + step) ?? []);
    const group = near.filter(
      (other) =>
        Math.abs(other.lat - pin.lat) < sameSpotDegrees && Math.abs(other.lng - pin.lng) < sameSpotDegrees
    );
    if (group.length < 2) return { pin, lng: pin.lng, lat: pin.lat };
    const angle = (group.indexOf(pin) * 2 * Math.PI) / group.length;
    return {
      pin,
      lng: pin.lng + Math.cos(angle) * offsetDegrees,
      lat: pin.lat + Math.sin(angle) * offsetDegrees,
    };
  });
}

function getBounds(points: { lat: number; lng: number }[]): [[number, number], [number, number]] {
  const lngs = points.map((point) => point.lng);
  const lats = points.map((point) => point.lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

/** A visitor further away than this is left out of the frame, so that the street stays readable. */
const NEAR_ME_DEGREES = 0.05;

interface PinMapProps {
  pins: NormalizedPin[];
  /** Present on a route: the pins are numbered in order and joined by these lines. */
  legs?: RouteLeg[];
  isStraight?: boolean;
  /** Walk Mode: frames this stop and the way to the next one. */
  focusIndex?: number;
  /** Where the visitor is. */
  me?: { lat: number; lng: number } | null;
  activeId?: string | null;
  onHover?: (id: string | null) => void;
  onSelect?: (id: string | null) => void;
  /** Leaves page scrolling alone: zooming needs Ctrl, Cmd or two fingers. */
  isEmbedded?: boolean;
  label: string;
}

/** Fills its parent, which must have a height. */
export default function PinMap({
  pins,
  legs,
  isStraight = false,
  focusIndex,
  me = null,
  activeId = null,
  onHover,
  onSelect,
  isEmbedded = false,
  label,
}: PinMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOverPin, setIsOverPin] = useState(false);
  const [zoom, setZoom] = useState(12);
  /** Once the visitor moves the map, resizing leaves it where they put it. */
  const hasMoved = useRef(false);

  const isRoute = legs !== undefined;
  const spread = useMemo(() => spreadPins(pins), [pins]);
  const offsets = useMemo(() => (isRoute ? separateMarkers(pins, zoom) : []), [isRoute, pins, zoom]);
  const active = spread.find(({ pin }) => pin.id === activeId);

  const pinData = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: spread.map(({ pin, lng, lat }) => ({
        type: 'Feature' as const,
        properties: { pinId: pin.id },
        geometry: { type: 'Point' as const, coordinates: [lng, lat] },
      })),
    }),
    [spread]
  );
  const routeData = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: (legs ?? []).map(({ line }, leg) => ({
        type: 'Feature' as const,
        properties: { leg },
        geometry: { type: 'LineString' as const, coordinates: line },
      })),
    }),
    [legs]
  );
  const stopData = useMemo(
    () => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'MultiPoint' as const, coordinates: pins.map(({ lng, lat }) => [lng, lat]) },
    }),
    [pins]
  );
  // The last stop has no way on, so the way that led to it stays lit.
  const activeLeg = focusIndex === undefined || !legs?.length ? null : Math.min(focusIndex, legs.length - 1);
  const routeStyle = useMemo(() => styleRoute(activeLeg, isStraight), [activeLeg, isStraight]);

  /** What the camera keeps in view. */
  const framed = useMemo(() => {
    if (focusIndex === undefined || !pins[focusIndex]) return pins;
    const stop = pins[focusIndex];
    const isNearMe = me && Math.abs(me.lat - stop.lat) < NEAR_ME_DEGREES && Math.abs(me.lng - stop.lng) < NEAR_ME_DEGREES;
    return [
      ...pins.slice(focusIndex, focusIndex + 2),
      ...(legs?.[focusIndex]?.line ?? []).map(([lng, lat]) => ({ lng, lat })),
      ...(isNearMe ? [me] : []),
    ];
  }, [pins, legs, focusIndex, me]);

  // The order of stops does not move the camera, only what there is to see.
  const frameKey = framed === pins ? pins.map((pin) => pin.id).sort().join() : getBounds(framed).join();
  const fittedKey = useRef(frameKey);
  useEffect(() => {
    if (fittedKey.current === frameKey || framed.length === 0) return;
    fittedKey.current = frameKey;
    hasMoved.current = false;
    mapRef.current?.fitBounds(getBounds(framed), { ...FIT, duration: 900 });
  }, [frameKey, framed]);

  function handleClick(event: MapMouseEvent) {
    const hit = getHit(event);
    if (hit?.layer?.id !== 'clusters' || hit.properties?.cluster_id === undefined) {
      onSelect?.(hit?.properties?.pinId ?? null);
      return;
    }
    hasMoved.current = true;
    const source = mapRef.current?.getSource('pins') as GeoJSONSource | undefined;
    source?.getClusterExpansionZoom(hit.properties.cluster_id, (failure, zoom) => {
      mapRef.current?.easeTo({
        center: hit.geometry.coordinates,
        zoom: (failure || !zoom ? CLUSTER_MAX_ZOOM : zoom) + 0.5,
        duration: 600,
      });
    });
  }

  function handleMove(event: MapMouseEvent) {
    const hit = getHit(event);
    setIsOverPin(Boolean(hit));
    onHover?.(hit?.properties?.pinId ?? null);
  }

  if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) {
    return <MapMessage>The map is switched off because NEXT_PUBLIC_MAPBOX_TOKEN is not set.</MapMessage>;
  }
  if (error) return <MapMessage>{error}</MapMessage>;

  return (
    <div
      role="region"
      aria-label={label}
      className={`size-full bg-mist transition-opacity duration-300 ${isReady ? '' : 'opacity-0'}`}
    >
      <MapboxMap
        ref={mapRef}
        initialViewState={
          pins.length === 0
            ? { longitude: -30, latitude: 40, zoom: 1.5 }
            : { bounds: getBounds(framed), fitBoundsOptions: FIT }
        }
        mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
        mapStyle="mapbox://styles/mapbox/light-v11"
        projection="mercator"
        cooperativeGestures={isEmbedded}
        dragRotate={false}
        interactiveLayerIds={isRoute ? [] : ['clusters', 'dot-targets']}
        cursor={isOverPin ? 'pointer' : 'grab'}
        onLoad={(event) => {
          paintMap(event.target);
          setZoom(event.target.getZoom());
          setIsReady(true);
        }}
        onError={(event) => {
          // A single missing tile is not worth an error message. A map that never starts is.
          if (!isReady) setError(`The map could not load: ${event.error.message}. Reload the page to try again.`);
        }}
        onZoom={isRoute ? (event) => setZoom(event.viewState.zoom) : undefined}
        onDragStart={() => {
          hasMoved.current = true;
        }}
        onZoomStart={(event) => {
          // Only a person's zoom carries the event that caused it. Our own framing does not.
          if ('originalEvent' in event && event.originalEvent) hasMoved.current = true;
        }}
        onResize={(event) => {
          // A narrower map would otherwise keep its zoom and cut off whatever is at the edges.
          const isShown = 0 < event.target.getContainer().clientWidth;
          if (isShown && !hasMoved.current && 0 < pins.length) event.target.fitBounds(getBounds(framed), { ...FIT, duration: 0 });
        }}
        onClick={handleClick}
        onMouseMove={handleMove}
        onMouseLeave={() => onHover?.(null)}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {isRoute ? (
          <>
            <Source id="route" type="geojson" data={routeData}>
              <Layer {...routeStyle.casing} />
              <Layer {...routeStyle.line} />
            </Source>
            <Source id="route-stops" type="geojson" data={stopData}>
              <Layer {...ROUTE_STOPS} />
            </Source>
          </>
        ) : (
          <Source
            id="pins"
            type="geojson"
            data={pinData}
            cluster
            clusterMaxZoom={CLUSTER_MAX_ZOOM}
            clusterRadius={CLUSTER_RADIUS_PX}
          >
            <Layer {...CLUSTERS} />
            <Layer {...CLUSTER_COUNT} />
            <Layer {...DOTS} />
            <Layer {...DOT_TARGETS} />
          </Source>
        )}

        {isRoute &&
          pins.map((pin, index) => (
            <Marker
              key={pin.id}
              longitude={pin.lng}
              latitude={pin.lat}
              offset={offsets[index]}
              style={{ zIndex: pin.id === activeId ? 2 : 1 }}
            >
              <button
                type="button"
                aria-label={`Stop ${index + 1}, ${pin.name}`}
                onMouseEnter={() => onHover?.(pin.id)}
                onMouseLeave={() => onHover?.(null)}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect?.(pin.id);
                }}
                className="grid size-11 place-items-center rounded-full"
              >
                <span
                  className={`grid place-items-center rounded-full border-[3px] size-8 border-white bg-plaque text-sm font-semibold text-white transition-transform duration-200 ease-out ${pin.id === activeId ? 'scale-[1.35]' : ''}`}
                >
                  {index + 1}
                </span>
              </button>
            </Marker>
          ))}

        {me && (
          <Marker longitude={me.lng} latitude={me.lat} style={{ pointerEvents: 'none', zIndex: 3 }}>
            <span className="block size-5 rounded-full border-[3px] border-plaque bg-white shadow-float">
              <span className="sr-only">You are here</span>
            </span>
          </Marker>
        )}

        {!isRoute && active && (
          <Marker longitude={active.lng} latitude={active.lat} style={{ pointerEvents: 'none', zIndex: 2 }}>
            <PinPicture
              key={active.pin.id}
              pin={active.pin}
              sizes="60px"
              className="size-[60px] rounded-full border-4 border-white bg-white outline-[3px] outline-plaque outline-solid transition-[opacity,scale] duration-150 ease-out starting:scale-90 starting:opacity-0"
            />
          </Marker>
        )}
      </MapboxMap>
    </div>
  );
}

function MapMessage({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="grid size-full place-items-center bg-mist p-8 text-center text-muted">
      <p className="max-w-[40ch]">{children}</p>
    </div>
  );
}
