import type {
  NormalizedPin,
  RecommendedArtistSummary,
  RouteLeg,
  RouteMatchTag,
  SmartRouteSummary,
  SmartStopMetadata,
  SpotifyArtistFrequencyItem,
  SpotifyExportTrackPayload,
  TravelMode,
} from './types';

export const STOP_DWELL_MINUTES = 25;
const WALK_SPEED_KMH = 4.5;
const DRIVE_URBAN_KMH = 32;
const DRIVE_INTERCITY_KMH = 65;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function getHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function optimizeStopsNearestNeighbor(stops: NormalizedPin[]): NormalizedPin[] {
  if (stops.length <= 2) {
    return [...stops];
  }

  const startStop = stops[0];
  const unvisited = stops.slice(1);
  const ordered: NormalizedPin[] = [startStop];
  let current = startStop;

  while (unvisited.length !== 0) {
    let nearestIdx = 0;
    let minDistance = Infinity;

    for (let i = 0; i < unvisited.length; i = i + 1) {
      const candidate = unvisited[i];
      const dist = getHaversineDistanceKm(
        current.lat,
        current.lng,
        candidate.lat,
        candidate.lng
      );
      if (dist < minDistance) {
        minDistance = dist;
        nearestIdx = i;
      }
    }

    const nextStop = unvisited.splice(nearestIdx, 1)[0];
    ordered.push(nextStop);
    current = nextStop;
  }

  return ordered;
}

export function calculateTotalRouteDistanceKm(stops: NormalizedPin[]): number {
  if (stops.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < stops.length - 1; i = i + 1) {
    total =
      total +
      getHaversineDistanceKm(
        stops[i].lat,
        stops[i].lng,
        stops[i + 1].lat,
        stops[i + 1].lng
      );
  }
  return total;
}

function normalizeMatchText(raw: string): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/-\s*\d{4}.*$/g, ' ')
    .replace(/remaster(ed)?/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/^the\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function artistsLooselyMatch(a: string, b: string): boolean {
  const normA = normalizeMatchText(a);
  const normB = normalizeMatchText(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  if (4 <= normA.length && normB.includes(normA)) return true;
  if (4 <= normB.length && normA.includes(normB)) return true;
  return false;
}

function songsLooselyMatch(pinSong: string, pinTitle: string, trackSong: string): boolean {
  const normTrack = normalizeMatchText(trackSong);
  if (normTrack.length < 3) return false;
  const normPinSong = normalizeMatchText(pinSong);
  const normPinTitle = normalizeMatchText(pinTitle);

  if (normPinSong) {
    if (normPinSong === normTrack) return true;
    if (4 <= normTrack.length && normPinSong.includes(normTrack)) return true;
    if (4 <= normPinSong.length && normTrack.includes(normPinSong)) return true;
  }

  if (normPinTitle && 4 <= normTrack.length && normPinTitle.includes(normTrack)) {
    return true;
  }

  return false;
}

export function estimateLegTravelMinutes(distanceKm: number, travelMode: TravelMode): number {
  if (distanceKm < 0.05) {
    return 0;
  }
  if (travelMode === 'WALKING') {
    return Math.max(1, Math.round((distanceKm / WALK_SPEED_KMH) * 60));
  }
  const speedKmh = distanceKm <= 15 ? DRIVE_URBAN_KMH : DRIVE_INTERCITY_KMH;
  return Math.max(2, Math.round((distanceKm / speedKmh) * 60));
}

/** Beyond this, two stops belong to different days or cities, so a walking time would be nonsense. */
export const FAR_KM = 60;

export function formatKm(km: number): string {
  if (km < 0.95) return `${Math.max(50, Math.round(km * 20) * 50)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en')} km`;
}

export function describeLeg({ km, minutes }: RouteLeg, mode: TravelMode): string {
  if (km < 0.05) return 'Next door';
  if (FAR_KM < km) return `${formatKm(km)} to the next area`;
  return `${formatKm(km)}, ${formatDurationMinutes(minutes)} ${mode === 'WALKING' ? 'on foot' : 'by car'}`;
}

/** Mapbox Directions takes at most this many points in one request. */
export const MAX_STREET_STOPS = 25;

/** The parts of a Mapbox Directions answer used here. */
export interface DirectionsResponse {
  code?: string;
  routes?: {
    legs: {
      /** Metres. */
      distance: number;
      /** Seconds. */
      duration: number;
      steps: { geometry: { coordinates: [lng: number, lat: number][] } }[];
    }[];
  }[];
}

/** One leg for each pair of stops. Null when there is no route in the answer. */
export function readDirectionsLegs(body: DirectionsResponse): RouteLeg[] | null {
  const legs = body.routes?.[0]?.legs;
  if (!legs?.length) return null;
  return legs.map((leg) => ({
    km: leg.distance / 1000,
    minutes: leg.distance < 50 ? 0 : Math.max(1, Math.round(leg.duration / 60)),
    line: leg.steps.flatMap((step) => step.geometry.coordinates),
  }));
}

/** What to show without street directions. */
export function buildStraightLegs(stops: NormalizedPin[], travelMode: TravelMode): RouteLeg[] {
  return stops.slice(1).map((stop, index) => {
    const from = stops[index];
    const km = getHaversineDistanceKm(from.lat, from.lng, stop.lat, stop.lng);
    return {
      km,
      minutes: estimateLegTravelMinutes(km, travelMode),
      line: [[from.lng, from.lat], [stop.lng, stop.lat]],
    };
  });
}

export function formatDurationMinutes(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  if (rounded < 60) {
    return `${rounded} min`;
  }
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (mins === 0) {
    return `${hours} h`;
  }
  return `${hours} h ${mins} min`;
}

function getPinSceneBucket(pin: NormalizedPin): string[] {
  const tags: string[] = [];
  if (Array.isArray(pin.sceneTags)) {
    for (let i = 0; i < pin.sceneTags.length; i = i + 1) {
      tags.push(String(pin.sceneTags[i]).toUpperCase());
    }
  }
  if (40.5 < pin.lat && pin.lat < 42.2 && -74.5 < pin.lng && pin.lng < -73.7) {
    tags.push('NYC_REGION');
  }
  if (33.5 < pin.lat && pin.lat < 35.5 && -119.0 < pin.lng && pin.lng < -110.0) {
    tags.push('SOCAL_REGION');
  }
  if (51.0 < pin.lat && pin.lat < 53.7 && -4.5 < pin.lng && pin.lng < 0.5) {
    tags.push('UK_REGION');
  }
  return tags;
}

export function buildTasteProfileForPins(
  allPins: NormalizedPin[],
  playlistTracks: SpotifyExportTrackPayload[],
  playlistArtistFreq: SpotifyArtistFrequencyItem[],
  topArtistNames: string[],
  manualArtistFilter: string
): {
  scoresByPinId: Record<string, { score: number; tag: RouteMatchTag; label: string }>;
  seedPinIds: Record<string, boolean>;
  suggestedArtists: RecommendedArtistSummary[];
  missingFromMapArtists: string[];
} {
  const scoresByPinId: Record<string, { score: number; tag: RouteMatchTag; label: string }> = {};
  const seedPinIds: Record<string, boolean> = {};
  const matchedSceneTags: Record<string, boolean> = {};
  const matchedArtistSet: Record<string, boolean> = {};

  // Phase A: Direct playlist track, playlist artist, top artist, and manual filter matches
  for (let i = 0; i < allPins.length; i = i + 1) {
    const pin = allPins[i];
    const idKey = String(pin.id);
    let bestScore = 0;
    let bestTag: RouteMatchTag = 'RECOMMENDED';
    let bestLabel = 'Fits your taste';

    // 1. Exact Song Match in selected Spotify playlist
    for (let t = 0; t < playlistTracks.length; t = t + 1) {
      const tr = playlistTracks[t];
      if (
        artistsLooselyMatch(pin.artist, tr.artist) &&
        songsLooselyMatch(pin.songOrAlbum, pin.title, tr.song)
      ) {
        bestScore = 100;
        bestTag = 'PLAYLIST_TRACK';
        bestLabel = 'In your playlist';
        break;
      }
    }

    // 2. Playlist Artist frequency match
    if (bestScore < 100 && 0 < playlistArtistFreq.length) {
      for (let f = 0; f < playlistArtistFreq.length; f = f + 1) {
        const entry = playlistArtistFreq[f];
        if (artistsLooselyMatch(pin.artist, entry.artist)) {
          const bonus = Math.min(25, entry.count * 4);
          if (55 + bonus > bestScore) {
            bestScore = 55 + bonus;
            bestTag = 'ARTIST_MATCH';
            bestLabel = 'Artist you love';
          }
          break;
        }
      }
    }

    // 3. Spotify Top Artists rank-weighted match
    if (bestScore < 95 && 0 < topArtistNames.length) {
      for (let a = 0; a < topArtistNames.length; a = a + 1) {
        if (artistsLooselyMatch(pin.artist, topArtistNames[a])) {
          const rankBonus = Math.max(0, 20 - a);
          const candidateScore = 50 + rankBonus;
          if (candidateScore > bestScore) {
            bestScore = candidateScore;
            bestTag = 'ARTIST_MATCH';
            bestLabel = 'Artist you love';
          }
          break;
        }
      }
    }

    // 4. Optional manual artist filter boost
    if (
      manualArtistFilter !== 'ALL' &&
      artistsLooselyMatch(pin.artist, manualArtistFilter) &&
      bestScore < 45
    ) {
      bestScore = 45;
      bestTag = 'ARTIST_MATCH';
      bestLabel = 'Artist you picked';
    }

    if (0 < bestScore) {
      seedPinIds[idKey] = true;
      matchedArtistSet[pin.artist] = true;
      const buckets = getPinSceneBucket(pin);
      for (let b = 0; b < buckets.length; b = b + 1) {
        matchedSceneTags[buckets[b]] = true;
      }
      scoresByPinId[idKey] = {
        score: bestScore,
        tag: bestTag,
        label: bestLabel,
      };
    }
  }

  // Phase B: Taste-adjacent scoring for non-matched pins (same era / scene / region)
  const adjacentArtistMap: Record<string, { count: number; reason: 'Your Taste' | 'Same Scene' }> = {};

  for (let i = 0; i < allPins.length; i = i + 1) {
    const pin = allPins[i];
    const idKey = String(pin.id);

    if (scoresByPinId[idKey]) {
      if (!adjacentArtistMap[pin.artist]) {
        adjacentArtistMap[pin.artist] = { count: 0, reason: 'Your Taste' };
      }
      adjacentArtistMap[pin.artist].count = adjacentArtistMap[pin.artist].count + 1;
      continue;
    }

    const buckets = getPinSceneBucket(pin);
    let sharesScene = false;
    for (let b = 0; b < buckets.length; b = b + 1) {
      if (matchedSceneTags[buckets[b]]) {
        sharesScene = true;
        break;
      }
    }

    scoresByPinId[idKey] = {
      score: sharesScene ? 24 : 10,
      tag: 'RECOMMENDED',
      label: sharesScene ? 'Fits your taste' : 'Nearby landmark',
    };

    if (sharesScene || Object.keys(seedPinIds).length === 0) {
      if (!adjacentArtistMap[pin.artist]) {
        adjacentArtistMap[pin.artist] = { count: 0, reason: 'Same Scene' };
      }
      adjacentArtistMap[pin.artist].count = adjacentArtistMap[pin.artist].count + 1;
    }
  }

  const suggestedArtists: RecommendedArtistSummary[] = Object.keys(adjacentArtistMap)
    .map(function (artistName: string) {
      return {
        artist: artistName,
        pinCount: adjacentArtistMap[artistName].count,
        reason: adjacentArtistMap[artistName].reason,
      };
    })
    .sort(function (a: RecommendedArtistSummary, b: RecommendedArtistSummary) {
      if (a.reason !== b.reason) {
        return a.reason === 'Your Taste' ? -1 : 1;
      }
      if (b.pinCount !== a.pinCount) {
        return b.pinCount - a.pinCount;
      }
      return a.artist.localeCompare(b.artist);
    })
    .slice(0, 8);

  // Identify Spotify top / playlist artists not yet present in Supabase/map pins
  const candidateTasteArtists: string[] = [];
  const seenTasteLower: Record<string, boolean> = {};

  for (let i = 0; i < playlistArtistFreq.length; i = i + 1) {
    const nm = playlistArtistFreq[i].artist;
    const lw = nm.toLowerCase();
    if (!seenTasteLower[lw]) {
      seenTasteLower[lw] = true;
      candidateTasteArtists.push(nm);
    }
  }
  for (let j = 0; j < topArtistNames.length; j = j + 1) {
    const nm = topArtistNames[j];
    const lw = nm.toLowerCase();
    if (!seenTasteLower[lw]) {
      seenTasteLower[lw] = true;
      candidateTasteArtists.push(nm);
    }
  }

  const missingFromMapArtists: string[] = candidateTasteArtists
    .filter(function (tasteArtist: string) {
      const presentOnMap = allPins.some(function (pin: NormalizedPin) {
        return artistsLooselyMatch(pin.artist, tasteArtist);
      });
      return !presentOnMap;
    })
    .slice(0, 10);

  return {
    scoresByPinId: scoresByPinId,
    seedPinIds: seedPinIds,
    suggestedArtists: suggestedArtists,
    missingFromMapArtists: missingFromMapArtists,
  };
}

export function findBestHubForTaste(
  allPins: NormalizedPin[],
  scoresByPinId: Record<string, { score: number; tag: RouteMatchTag; label: string }>,
  travelMode: TravelMode,
  budgetMinutes: number
): { lat: number; lng: number; label: string; anchorPinId: string } | null {
  if (allPins.length === 0) return null;

  let radiusKm = travelMode === 'WALKING' ? 6 : 65;
  if (budgetMinutes === 0) {
    radiusKm = 180;
  } else if (budgetMinutes <= 90 && travelMode === 'WALKING') {
    radiusKm = 3.5;
  } else if (budgetMinutes <= 180 && travelMode === 'DRIVING') {
    radiusKm = 35;
  }

  let bestHubPin = allPins[0];
  let bestClusterScore = -1;
  let bestMatchCount = -1;

  for (let i = 0; i < allPins.length; i = i + 1) {
    const candidate = allPins[i];
    let clusterScore = 0;
    let matchCount = 0;

    for (let j = 0; j < allPins.length; j = j + 1) {
      const other = allPins[j];
      const dist = getHaversineDistanceKm(candidate.lat, candidate.lng, other.lat, other.lng);
      if (dist <= radiusKm) {
        const meta = scoresByPinId[String(other.id)];
        const sc = meta ? meta.score : 10;
        clusterScore = clusterScore + sc;
        if (meta && (meta.tag === 'PLAYLIST_TRACK' || meta.tag === 'ARTIST_MATCH')) {
          matchCount = matchCount + 1;
        }
      }
    }

    if (
      clusterScore > bestClusterScore ||
      (clusterScore === bestClusterScore && matchCount > bestMatchCount)
    ) {
      bestClusterScore = clusterScore;
      bestMatchCount = matchCount;
      bestHubPin = candidate;
    }
  }

  return {
    lat: bestHubPin.lat,
    lng: bestHubPin.lng,
    label: bestHubPin.title,
    anchorPinId: String(bestHubPin.id),
  };
}

export function generateSmartItinerary(params: {
  allPins: NormalizedPin[];
  startLat: number;
  startLng: number;
  startLabel: string;
  anchorPinId: string | null;
  timeBudgetMinutes: number;
  travelMode: TravelMode;
  scoresByPinId: Record<string, { score: number; tag: RouteMatchTag; label: string }>;
  seedPinIds: Record<string, boolean>;
  sourceLabel: string;
  noticeMessage: string | null;
}): {
  stops: NormalizedPin[];
  metaById: Record<string, SmartStopMetadata>;
  summary: SmartRouteSummary;
} {
  const allPins = params.allPins;
  const timeBudget = params.timeBudgetMinutes;
  const travelMode = params.travelMode;
  const scoresByPinId = params.scoresByPinId;
  const seedPinIds = params.seedPinIds;
  const seedCount = Object.keys(seedPinIds).length;

  const maxRoadTripStops = 10;
  const selectedStops: NormalizedPin[] = [];
  const metaById: Record<string, SmartStopMetadata> = {};
  const visitedIds: Record<string, boolean> = {};

  let currentLat = params.startLat;
  let currentLng = params.startLng;
  let elapsedMinutes = 0;
  let totalDistanceKm = 0;
  let totalTravelMinutes = 0;
  let totalDwellMinutes = 0;

  // If the user explicitly picked a specific pin as the starting point, add it first
  if (params.anchorPinId) {
    const startPin = allPins.find(function (p: NormalizedPin) {
      return String(p.id) === String(params.anchorPinId);
    });
    if (startPin) {
      const idStr = String(startPin.id);
      const startMeta = scoresByPinId[idStr] || {
        score: 10,
        tag: 'RECOMMENDED' as RouteMatchTag,
        label: 'Starting point',
      };
      const canFitStart = timeBudget === 0 || STOP_DWELL_MINUTES <= timeBudget;
      if (canFitStart) {
        selectedStops.push(startPin);
        visitedIds[idStr] = true;
        metaById[idStr] = {
          pinId: idStr,
          legDistanceKm: 0,
          legTravelMinutes: 0,
          dwellMinutes: STOP_DWELL_MINUTES,
          matchTag: startMeta.tag,
          matchLabel: startMeta.label,
          score: startMeta.score,
        };
        elapsedMinutes = STOP_DWELL_MINUTES;
        totalDwellMinutes = STOP_DWELL_MINUTES;
        currentLat = startPin.lat;
        currentLng = startPin.lng;
      }
    }
  }

  // Greedy time-constrained orienteering loop
  while (true) {
    if (timeBudget === 0 && maxRoadTripStops <= selectedStops.length) {
      break;
    }

    let bestCandidate: NormalizedPin | null = null;
    let bestUtility = -1;
    let bestLegKm = 0;
    let bestLegMins = 0;
    let bestMeta: { score: number; tag: RouteMatchTag; label: string } | null = null;

    for (let i = 0; i < allPins.length; i = i + 1) {
      const pin = allPins[i];
      const idStr = String(pin.id);
      if (visitedIds[idStr]) {
        continue;
      }

      const legKm = getHaversineDistanceKm(currentLat, currentLng, pin.lat, pin.lng);
      const legMins = estimateLegTravelMinutes(legKm, travelMode);
      const stepCost = legMins + STOP_DWELL_MINUTES;

      if (0 < timeBudget && timeBudget < elapsedMinutes + stepCost) {
        continue;
      }

      // On unlimited Road Trip mode, prefer exact/artist matches first if enough exist
      const meta = scoresByPinId[idStr] || {
        score: 10,
        tag: 'RECOMMENDED' as RouteMatchTag,
        label: 'Nearby landmark',
      };

      if (
        timeBudget === 0 &&
        4 <= selectedStops.length &&
        0 < seedCount &&
        meta.tag === 'RECOMMENDED'
      ) {
        continue;
      }

      let utility = 0;
      if (0 < timeBudget) {
        utility = (meta.score * meta.score) / (stepCost + 10);
      } else {
        utility = (meta.score * 120) / Math.max(2, legKm + 8);
      }

      if (utility > bestUtility) {
        bestUtility = utility;
        bestCandidate = pin;
        bestLegKm = legKm;
        bestLegMins = legMins;
        bestMeta = meta;
      }
    }

    if (!bestCandidate || !bestMeta) {
      break;
    }

    const chosenId = String(bestCandidate.id);
    selectedStops.push(bestCandidate);
    visitedIds[chosenId] = true;

    metaById[chosenId] = {
      pinId: chosenId,
      legDistanceKm: bestLegKm,
      legTravelMinutes: bestLegMins,
      dwellMinutes: STOP_DWELL_MINUTES,
      matchTag: bestMeta.tag,
      matchLabel: bestMeta.label,
      score: bestMeta.score,
    };

    totalDistanceKm = totalDistanceKm + bestLegKm;
    totalTravelMinutes = totalTravelMinutes + bestLegMins;
    totalDwellMinutes = totalDwellMinutes + STOP_DWELL_MINUTES;
    elapsedMinutes = elapsedMinutes + bestLegMins + STOP_DWELL_MINUTES;
    currentLat = bestCandidate.lat;
    currentLng = bestCandidate.lng;
  }

  return {
    stops: selectedStops,
    metaById: metaById,
    summary: {
      startLabel: params.startLabel,
      totalDurationMinutes: elapsedMinutes,
      budgetMinutes: timeBudget,
      totalDistanceKm: totalDistanceKm,
      totalTravelMinutes: totalTravelMinutes,
      totalDwellMinutes: totalDwellMinutes,
      travelMode: travelMode,
      noticeMessage: params.noticeMessage,
      sourceLabel: params.sourceLabel,
    },
  };
}

export function requestBrowserGps(): Promise<{
  ok: boolean;
  lat: number;
  lng: number;
  errorMessage: string;
}> {
  return new Promise(function (resolve) {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      resolve({
        ok: false,
        lat: 0,
        lng: 0,
        errorMessage: 'Geolocation is not supported in this browser.',
      });
      return;
    }

    try {
      navigator.geolocation.getCurrentPosition(
        function (pos: GeolocationPosition) {
          resolve({
            ok: true,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            errorMessage: '',
          });
        },
        function (err: GeolocationPositionError) {
          resolve({
            ok: false,
            lat: 0,
            lng: 0,
            errorMessage: err.message || 'Location permission was denied.',
          });
        },
        {
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 60000,
        }
      );
    } catch {
      resolve({
        ok: false,
        lat: 0,
        lng: 0,
        errorMessage: 'Unable to read GPS location.',
      });
    }
  });
}

/** Google reads at most three stops between start and end in a phone's browser, and nine elsewhere. */
export const PHONE_LINK_STOPS = 5;
export const LINK_STOPS = 9;

/** One list for each Google Maps link. Each starts where the last one ended. */
export function splitForGoogleMaps<Stop>(stops: Stop[], perLink: number): Stop[][] {
  const parts: Stop[][] = [];
  for (let start = 0; start < stops.length - 1; start += perLink - 1) parts.push(stops.slice(start, start + perLink));
  return parts;
}

export function buildGoogleMapsDirectionsUrl(
  tourStops: NormalizedPin[],
  travelMode: TravelMode
) {
  if (tourStops.length < 2) return 'https://www.google.com/maps';

  const firstStop = tourStops[0];
  const lastStop = tourStops[tourStops.length - 1];
  const origin = `${firstStop.lat},${firstStop.lng}`;
  const destination = `${lastStop.lat},${lastStop.lng}`;
  const mapsTravelMode = travelMode === 'WALKING' ? 'walking' : 'driving';

  let url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    origin
  )}&destination=${encodeURIComponent(destination)}&travelmode=${mapsTravelMode}`;

  if (2 < tourStops.length) {
    const middleStops = tourStops.slice(1, tourStops.length - 1);
    const waypointsPipe = middleStops
      .map(function (stop) {
        return `${stop.lat},${stop.lng}`;
      })
      .join('|');
    url = `${url}&waypoints=${encodeURIComponent(waypointsPipe)}`;
  }

  return url;
}

export function buildGoogleMapsUrl(pin: NormalizedPin) {
  const baseUrl = `https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lng}`;
  return pin.placeId
    ? `${baseUrl}&query_place_id=${encodeURIComponent(pin.placeId)}`
    : baseUrl;
}
