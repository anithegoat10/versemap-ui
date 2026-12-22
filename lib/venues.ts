import { getHaversineDistanceKm } from './routing';
import type { NormalizedPin } from './types';

/** Two pins closer than this share one marker on the map. */
const SAME_DOOR_KM = 0.03;
/** On a landmark's page the house next door still counts as being there. */
const RIGHT_HERE_KM = 0.06;
/** One address can be placed on either side of a large building, but not further apart than this. */
const SAME_ADDRESS_KM = 0.25;
const SHORT_WALK_KM = 1.5;

export interface NearbyPin {
  pin: NormalizedPin;
  distanceKm: number;
}

/** A street name alone is not an address: it needs a house number. */
function isSameAddress(a: NormalizedPin, b: NormalizedPin): boolean {
  if (a.placeId && a.placeId === b.placeId) return true;
  const street = a.streetAddress?.toLowerCase();
  return Boolean(street && /\d/.test(street) && street === b.streetAddress?.toLowerCase() && a.city === b.city);
}

function isSameVenue(a: NormalizedPin, b: NormalizedPin, km: number, withinKm: number): boolean {
  return km <= withinKm || (km <= SAME_ADDRESS_KM && isSameAddress(a, b));
}

/** The pins at each address, in the order given. A venue stands where its first pin stands. */
export function groupByVenue(pins: NormalizedPin[]): NormalizedPin[][] {
  const venues: NormalizedPin[][] = [];
  for (const pin of pins) {
    const venue = venues.find(([first]) => {
      // Cheaper than the distance, and rules out nearly every pair.
      if (0.003 < Math.abs(first.lat - pin.lat)) return false;
      return isSameVenue(first, pin, getHaversineDistanceKm(first.lat, first.lng, pin.lat, pin.lng), SAME_DOOR_KM);
    });
    if (venue) venue.push(pin);
    else venues.push([pin]);
  }
  return venues;
}

/** Who else stood here, and what is a short walk away, nearest first. */
export function listAround(pins: NormalizedPin[], from: NormalizedPin): { here: NearbyPin[]; walk: NearbyPin[] } {
  const around = pins
    .filter((pin) => pin.id !== from.id)
    .map((pin) => ({ pin, distanceKm: getHaversineDistanceKm(from.lat, from.lng, pin.lat, pin.lng) }))
    .filter(({ distanceKm }) => distanceKm <= SHORT_WALK_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm);
  // A pin that only marks a district cannot say who stood at one door.
  const isHere = ({ pin, distanceKm }: NearbyPin) =>
    !pin.isApproximate && !from.isApproximate && isSameVenue(from, pin, distanceKm, RIGHT_HERE_KM);
  return { here: around.filter(isHere), walk: around.filter((item) => !isHere(item)) };
}
