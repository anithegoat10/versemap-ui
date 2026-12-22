import { Suspense } from 'react';
import type { Metadata } from 'next';
import ExploreView, { CardSkeletons } from '../../components/ExploreView';

export const metadata: Metadata = {
  title: 'Explore the map',
  description: 'Search music landmarks by city, artist, song or era, on a list and a street map side by side.',
};

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="page pt-8">
          <h1 className="title text-[34px] leading-tight md:text-[40px]">Explore the map</h1>
          <CardSkeletons />
        </div>
      }
    >
      <ExploreView />
    </Suspense>
  );
}
