import type { Metadata } from 'next';
import TrailBuilder from '../../components/TrailBuilder';
import TrailCard from '../../components/TrailCard';
import { getPins } from '../../lib/cachedPins';
import { listAllTrails } from '../../lib/curatedTrails';

export const metadata: Metadata = {
  title: 'Listening trails',
  description: 'Ready-made music walks by city and era, or a route built around your own Spotify artists.',
};

export default async function TrailsPage() {
  const trails = listAllTrails(await getPins());
  return (
    <>
      <div className="page pt-10 md:pt-14">
        <h1 className="title text-[42px] leading-[1.05] md:text-[60px] xl:text-[72px]">Listening trails</h1>
        <p className="mt-5 max-w-[56ch] text-lg leading-7 text-muted md:text-xl md:leading-8">
          Each trail puts the stops in walking order, with a story and 30 seconds of music at each one.
        </p>
      </div>
      {0 < trails.length && (
        <section aria-label="All trails" className="mt-10 bg-mist py-10 md:mt-14 md:py-16">
          <div className="page grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
            {trails.map((trail, index) => (
              // A wide first card keeps the pairs below it even.
              <TrailCard key={trail.slug} trail={trail} isWide={index === 0 && trails.length % 2 === 1} />
            ))}
          </div>
        </section>
      )}
      <TrailBuilder />
    </>
  );
}
