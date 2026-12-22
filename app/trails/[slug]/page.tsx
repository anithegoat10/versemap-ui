import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AddStopsButton from '../../../components/AddStopsButton';
import Itinerary from '../../../components/Itinerary';
import { getPins } from '../../../lib/cachedPins';
import { listAllTrails } from '../../../lib/curatedTrails';

async function getTrail(params: PageProps<'/trails/[slug]'>['params']) {
  const { slug } = await params;
  return listAllTrails(await getPins()).find((trail) => trail.slug === slug);
}

export async function generateStaticParams() {
  const trails = listAllTrails(await getPins());
  // Next.js needs at least one entry. This one leads to the not found page.
  return trails.length === 0 ? [{ slug: 'none' }] : trails.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/trails/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const trail = await getTrail(params);
  if (!trail) return { title: 'Trail not found' };
  const title = `${trail.title}, a listening trail`;
  const { description } = trail;
  return {
    title,
    description,
    // The picture comes from opengraph-image.tsx. Naming one here would replace it.
    openGraph: { siteName: 'VerseMap', type: 'article', title, description, url: `/trails/${slug}` },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default function TrailPage({ params }: PageProps<'/trails/[slug]'>) {
  return (
    <div className="page pt-10 md:pt-14">
      <Suspense
        fallback={
          <p role="status" className="text-lg text-muted">
            Loading this trail
          </p>
        }
      >
        <TrailDetail params={params} />
      </Suspense>
    </div>
  );
}

async function TrailDetail({ params }: Pick<PageProps<'/trails/[slug]'>, 'params'>) {
  const trail = await getTrail(params);
  if (!trail) notFound();
  const intro = `${trail.years ? `${trail.years}. ` : ''}${trail.description}`;
  return (
    <>
      <h1 className="title max-w-[20ch] text-[42px] leading-[1.05] md:text-[60px] xl:text-[72px]">{trail.title}</h1>
      <p className="mt-5 mb-10 max-w-[56ch] text-lg leading-7 text-muted md:text-xl md:leading-8">
        {intro}
      </p>
      <Itinerary
        name={trail.title}
        intro={intro}
        path={`/trails/${trail.slug}`}
        stops={trail.stops}
        reasons={trail.transitions}
      >
        <AddStopsButton ids={trail.stops.map((stop) => stop.id)} />
      </Itinerary>
    </>
  );
}
