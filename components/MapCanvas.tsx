import { useMemo, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import MapboxMap, {
  Marker,
  NavigationControl,
  Source,
  Layer,
  MapRef,
} from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { getCategoryColor } from '../lib/pinData';
import type { NormalizedPin, ViewportBounds } from '../lib/types';

const INITIAL_MAP_VIEW = {
  latitude: 40.0,
  longitude: -30.0,
  zoom: 2.2,
};

const DEFAULT_BOUNDS: ViewportBounds = {
  north: 85,
  south: -85,
  east: 180,
  west: -180,
};

const MAP_CONTAINER_STYLE = {
  width: '100%',
  height: '100%',
};

const ROUTE_LINE_LAYOUT: any = {
  'line-join': 'round',
  'line-cap': 'round',
};

const ROUTE_GLOW_PAINT: any = {
  'line-color': '#f59e0b',
  'line-width': 9,
  'line-opacity': 0.28,
  'line-blur': 4,
};

const ROUTE_DASH_PAINT: any = {
  'line-color': '#fbbf24',
  'line-width': 3,
  'line-opacity': 0.95,
  'line-dasharray': [2, 2],
};

const INTERACTIVE_LAYER_IDS = ['clusters'];
const CLUSTER_MAX_ZOOM = 13;
const CLUSTER_RADIUS_PX = 42;

const CLUSTER_FILTER: any = ['has', 'point_count'];

const CLUSTER_CIRCLE_PAINT: any = {
  'circle-color': [
    'step',
    ['get', 'point_count'],
    '#f59e0b',
    8,
    '#ec4899',
    25,
    '#a855f7',
  ],
  'circle-radius': ['step', ['get', 'point_count'], 19, 8, 24, 25, 30],
  'circle-stroke-width': 2.5,
  'circle-stroke-color': '#09090b',
};

const CLUSTER_COUNT_LAYOUT: any = {
  'text-field': '{point_count_abbreviated}',
  'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
  'text-size': 13,
};

const CLUSTER_COUNT_PAINT: any = {
  'text-color': '#09090b',
};

function projectToWorldPixels(
  lat: number,
  lng: number,
  zoom: number
): { x: number; y: number } {
  const worldSize = 512 * Math.pow(2, Math.floor(zoom));
  const x = ((lng + 180) / 360) * worldSize;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clampedSin = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const y =
    (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * worldSize;
  return { x: x, y: y };
}

function isPinWithinBounds(lat: number, lng: number, bounds: ViewportBounds): boolean {
  const latMargin = 0.08;
  const lngMargin = 0.08;
  if (lat < bounds.south - latMargin || bounds.north + latMargin < lat) {
    return false;
  }
  if (bounds.west <= bounds.east) {
    return bounds.west - lngMargin <= lng && lng <= bounds.east + lngMargin;
  }
  return bounds.west - lngMargin <= lng || lng <= bounds.east + lngMargin;
}

interface MapCanvasProps {
  mapRef: RefObject<MapRef | null>;
  filteredPins: NormalizedPin[];
  tourStops: NormalizedPin[];
  isRouteOptimized: boolean;
  selectedPin: NormalizedPin | null;
  setSelectedPin: Dispatch<SetStateAction<NormalizedPin | null>>;
  brokenImageIds: Record<string, boolean>;
  setBrokenImageIds: Dispatch<SetStateAction<Record<string, boolean>>>;
}

export default function MapCanvas({
  mapRef,
  filteredPins,
  tourStops,
  isRouteOptimized,
  selectedPin,
  setSelectedPin,
  brokenImageIds,
  setBrokenImageIds,
}: MapCanvasProps) {
  const [mapCursor, setMapCursor] = useState('grab');
  const [mapZoom, setMapZoom] = useState(INITIAL_MAP_VIEW.zoom);
  const [mapBounds, setMapBounds] = useState(DEFAULT_BOUNDS as ViewportBounds);
  const [hoveredPinId, setHoveredPinId] = useState(null as string | number | null);

  const syncViewportState = function () {
    if (!mapRef.current) return;
    const currentZoom = mapRef.current.getZoom();
    if (typeof currentZoom === 'number' && !Number.isNaN(currentZoom)) {
      setMapZoom(currentZoom);
    }
    const b = mapRef.current.getBounds();
    if (b) {
      setMapBounds({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      });
    }
  };

  const spiderfiedPins: NormalizedPin[] = useMemo(
    function () {
      const threshold = 0.00055;
      const offsetRadius = 0.00026;

      return filteredPins.map(function (pin, idx) {
        const clusterMembers = filteredPins.filter(function (other) {
          return (
            Math.abs(other.lat - pin.lat) < threshold &&
            Math.abs(other.lng - pin.lng) < threshold
          );
        });

        if (clusterMembers.length <= 1) {
          return {
            ...pin,
            displayLat: pin.lat,
            displayLng: pin.lng,
          };
        }

        const positionInCluster = clusterMembers.findIndex(function (member) {
          return member.id === pin.id;
        });
        const safeIndex = positionInCluster === -1 ? idx : positionInCluster;
        const angle = (safeIndex * 2 * Math.PI) / clusterMembers.length;

        return {
          ...pin,
          displayLat: pin.lat + Math.sin(angle) * offsetRadius,
          displayLng: pin.lng + Math.cos(angle) * offsetRadius,
        };
      });
    },
    [filteredPins]
  );

  const pinsGeoJson: any = useMemo(
    function () {
      const features = spiderfiedPins.map(function (pin) {
        const isCurrentSelected = selectedPin
          ? String(selectedPin.id) === String(pin.id)
          : false;

        return {
          type: 'Feature',
          properties: {
            pinId: String(pin.id),
            title: pin.title,
            artist: pin.artist,
            category: pin.category,
            color: getCategoryColor(pin.category),
            isSelected: isCurrentSelected,
          },
          geometry: {
            type: 'Point',
            coordinates: [pin.displayLng ?? pin.lng, pin.displayLat ?? pin.lat],
          },
        };
      });

      return {
        type: 'FeatureCollection',
        features: features,
      };
    },
    [spiderfiedPins, selectedPin]
  );

  const visibleHtmlPins: NormalizedPin[] = useMemo(
    function () {
      const projectedList = spiderfiedPins.map(function (pin) {
        const lat = pin.displayLat ?? pin.lat;
        const lng = pin.displayLng ?? pin.lng;
        const px = projectToWorldPixels(lat, lng, mapZoom);
        return {
          pin: pin,
          lat: lat,
          lng: lng,
          x: px.x,
          y: px.y,
        };
      });

      const result: NormalizedPin[] = [];
      const addedIds = new Set<string>();

      for (let i = 0; i < projectedList.length; i = i + 1) {
        const item = projectedList[i];
        const pinIdStr = String(item.pin.id);

        const isTourStop = tourStops.some(function (stop) {
          return String(stop.id) === pinIdStr;
        });
        const isCurrentSelected = selectedPin
          ? String(selectedPin.id) === pinIdStr
          : false;

        if (isTourStop || isCurrentSelected) {
          result.push(item.pin);
          addedIds.add(pinIdStr);
          continue;
        }

        if (!isPinWithinBounds(item.lat, item.lng, mapBounds)) {
          continue;
        }

        if (CLUSTER_MAX_ZOOM < mapZoom) {
          result.push(item.pin);
          addedIds.add(pinIdStr);
          continue;
        }

        let hasClusterNeighbor = false;
        for (let j = 0; j < projectedList.length; j = j + 1) {
          if (i === j) continue;
          const other = projectedList[j];
          const dx = item.x - other.x;
          const dy = item.y - other.y;
          const distPx = Math.sqrt(dx * dx + dy * dy);
          if (distPx <= CLUSTER_RADIUS_PX) {
            hasClusterNeighbor = true;
            break;
          }
        }

        if (!hasClusterNeighbor) {
          result.push(item.pin);
          addedIds.add(pinIdStr);
        }
      }

      for (let k = 0; k < tourStops.length; k = k + 1) {
        const stop = tourStops[k];
        const stopIdStr = String(stop.id);
        if (!addedIds.has(stopIdStr)) {
          result.push(stop);
          addedIds.add(stopIdStr);
        }
      }

      return result;
    },
    [spiderfiedPins, mapZoom, mapBounds, tourStops, selectedPin]
  );

  const getTourStopNumber = function (pinId: string | number) {
    const index = tourStops.findIndex(function (stop) {
      return String(stop.id) === String(pinId);
    });
    return index === -1 ? null : index + 1;
  };

  const routeGeoJson: any = useMemo(
    function () {
      if (!isRouteOptimized || tourStops.length < 2) {
        return null;
      }

      const coordinates = tourStops.map(function (stop) {
        const spiderMatch = spiderfiedPins.find(function (sp) {
          return String(sp.id) === String(stop.id);
        });
        const lng = spiderMatch ? (spiderMatch.displayLng ?? stop.lng) : stop.lng;
        const lat = spiderMatch ? (spiderMatch.displayLat ?? stop.lat) : stop.lat;
        return [lng, lat];
      });

      return {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: coordinates,
            },
          },
        ],
      };
    },
    [isRouteOptimized, tourStops, spiderfiedPins]
  );

  const handleMapClick = function (e: any) {
    if (!mapRef.current) {
      setSelectedPin(null);
      return;
    }

    const renderedFeatures = mapRef.current.queryRenderedFeatures(e.point, {
      layers: INTERACTIVE_LAYER_IDS,
    });

    if (!renderedFeatures || renderedFeatures.length === 0) {
      setSelectedPin(null);
      return;
    }

    const topFeature: any = renderedFeatures[0];
    const layerId = topFeature.layer ? topFeature.layer.id : '';

    if (layerId === 'clusters') {
      const clusterId = topFeature.properties ? topFeature.properties.cluster_id : null;
      const pointGeometry: any = topFeature.geometry;
      const clusterCoords =
        pointGeometry && Array.isArray(pointGeometry.coordinates)
          ? pointGeometry.coordinates
          : null;

      const geoJsonSource: any = mapRef.current.getSource('pins');

      if (
        geoJsonSource &&
        typeof geoJsonSource.getClusterExpansionZoom === 'function' &&
        clusterId !== null &&
        clusterCoords
      ) {
        geoJsonSource.getClusterExpansionZoom(
          clusterId,
          function (err: any, expansionZoom: number) {
            if (!err && mapRef.current) {
              mapRef.current.flyTo({
                center: [clusterCoords[0], clusterCoords[1]],
                zoom: Math.min(expansionZoom + 0.5, 16),
                duration: 750,
                essential: true,
              });
            }
          }
        );
      } else if (clusterCoords) {
        const currentZoom = mapRef.current.getZoom() || 3;
        mapRef.current.flyTo({
          center: [clusterCoords[0], clusterCoords[1]],
          zoom: Math.min(currentZoom + 2.5, 16),
          duration: 750,
          essential: true,
        });
      }
    }
  };

  const handleMapMouseMove = function (e: any) {
    if (!mapRef.current) return;
    const hovered = mapRef.current.queryRenderedFeatures(e.point, {
      layers: INTERACTIVE_LAYER_IDS,
    });
    if (hovered && 0 < hovered.length) {
      setMapCursor('pointer');
    } else {
      setMapCursor('grab');
    }
  };

  return (
    <MapboxMap
      ref={mapRef}
      initialViewState={INITIAL_MAP_VIEW}
      mapStyle="mapbox://styles/mapbox/dark-v11"
      mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
      style={MAP_CONTAINER_STYLE}
      interactiveLayerIds={INTERACTIVE_LAYER_IDS}
      cursor={mapCursor}
      onLoad={syncViewportState}
      onMove={syncViewportState}
      onMoveEnd={syncViewportState}
      onClick={handleMapClick}
      onMouseMove={handleMapMouseMove}
    >
      <NavigationControl position="bottom-right" />

      {routeGeoJson && (
        <Source id="tour-bus-route" type="geojson" data={routeGeoJson}>
          <Layer
            id="tour-bus-route-glow"
            type="line"
            layout={ROUTE_LINE_LAYOUT}
            paint={ROUTE_GLOW_PAINT}
          />
          <Layer
            id="tour-bus-route-dash"
            type="line"
            layout={ROUTE_LINE_LAYOUT}
            paint={ROUTE_DASH_PAINT}
          />
        </Source>
      )}

      <Source
        id="pins"
        type="geojson"
        data={pinsGeoJson}
        cluster={true}
        clusterMaxZoom={CLUSTER_MAX_ZOOM}
        clusterRadius={CLUSTER_RADIUS_PX}
      >
        <Layer
          id="clusters"
          type="circle"
          filter={CLUSTER_FILTER}
          paint={CLUSTER_CIRCLE_PAINT}
        />
        <Layer
          id="cluster-count"
          type="symbol"
          filter={CLUSTER_FILTER}
          layout={CLUSTER_COUNT_LAYOUT}
          paint={CLUSTER_COUNT_PAINT}
        />
      </Source>

      {visibleHtmlPins.map(function (pin) {
        const pinColor = getCategoryColor(pin.category);
        const pinIdKey = String(pin.id);
        const isSelected = selectedPin
          ? String(selectedPin.id) === pinIdKey
          : false;
        const isHovered = hoveredPinId !== null && String(hoveredPinId) === pinIdKey;
        const stopNumber = getTourStopNumber(pin.id);
        const markerLat = pin.displayLat ?? pin.lat;
        const markerLng = pin.displayLng ?? pin.lng;
        const hasValidImage = Boolean(pin.image_url) && !brokenImageIds[pinIdKey];

        let markerScale = 'scale(1)';
        if (isSelected) {
          markerScale = 'scale(1.3)';
        } else if (isHovered) {
          markerScale = 'scale(1.15)';
        }

        return (
          <Marker
            key={`image-marker-${pin.id}`}
            latitude={markerLat}
            longitude={markerLng}
            anchor="bottom"
            onClick={function (e) {
              e.originalEvent.stopPropagation();
              setSelectedPin(pin);
              if (mapRef.current) {
                mapRef.current.flyTo({
                  center: [pin.lng, pin.lat],
                  zoom: Math.max(mapRef.current.getZoom() || 11, 14),
                  duration: 900,
                });
              }
            }}
          >
            <div
              title={`${pin.title} (${pin.artist})`}
              onMouseEnter={function () {
                setHoveredPinId(pin.id);
              }}
              onMouseLeave={function () {
                setHoveredPinId(null);
              }}
              style={{
                position: 'relative',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                transform: markerScale,
                transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
                zIndex: isSelected ? 25 : isHovered ? 18 : stopNumber !== null ? 12 : 4,
              }}
            >
              {stopNumber !== null && (
                <div
                  style={{
                    position: 'absolute',
                    top: -7,
                    right: -7,
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    backgroundColor: isRouteOptimized ? '#10b981' : '#f59e0b',
                    color: '#09090b',
                    fontSize: 11,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid #09090b',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.65)',
                    zIndex: 6,
                  }}
                >
                  {stopNumber}
                </div>
              )}

              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  backgroundColor: hasValidImage ? '#18181b' : pinColor,
                  border: isSelected
                    ? '2.5px solid #ffffff'
                    : `2.5px solid ${pinColor}`,
                  boxShadow: isSelected
                    ? `0 0 20px ${pinColor}, 0 0 8px #ffffff`
                    : isHovered
                    ? `0 0 14px ${pinColor}`
                    : `0 3px 10px rgba(0,0,0,0.75), 0 0 8px ${pinColor}55`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {hasValidImage && pin.image_url ? (
                  <img
                    src={pin.image_url}
                    alt={pin.title}
                    onError={function () {
                      setBrokenImageIds(function (prev) {
                        const next = { ...prev };
                        next[pinIdKey] = true;
                        return next;
                      });
                    }}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      borderRadius: '50%',
                      display: 'block',
                    }}
                  />
                ) : (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#09090b',
                    }}
                  >
                    {pin.artist.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              <div
                style={{
                  width: 0,
                  height: 0,
                  borderLeft: '6px solid transparent',
                  borderRight: '6px solid transparent',
                  borderTop: isSelected
                    ? '8px solid #ffffff'
                    : `8px solid ${pinColor}`,
                  marginTop: -1,
                }}
              />
            </div>
          </Marker>
        );
      })}
    </MapboxMap>
  );
}
