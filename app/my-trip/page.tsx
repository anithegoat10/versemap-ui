import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CardSkeletons } from '../../components/ExploreView';
import TripView, { TripTitle } from '../../components/TripView';

export const metadata: Metadata = {
  title: 'My Trip',
  description: 'The landmarks you saved, on one map and in walking order.',
};

export default function MyTripPage() {
  return (
    <div className="page pt-10 md:pt-14">
      <Suspense
        fallback={
          <>
            <TripTitle>My Trip</TripTitle>
            <CardSkeletons />
          </>
        }
      >
        <TripView />
      </Suspense>
    </div>
  );
}
