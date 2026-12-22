'use client';

import { addTripStops } from '../lib/trip';

export default function AddStopsButton({ ids }: { ids: string[] }) {
  return (
    <button type="button" onClick={() => addTripStops(ids)} className="btn btn-line">
      Save all to My Trip
    </button>
  );
}
