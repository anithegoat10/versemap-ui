import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getPins } from '../../lib/cachedPins';
import SuggestForm, { PrefilledForm } from './SuggestForm';
import type { PinOption } from './SuggestForm';

const title = 'Suggest a landmark';
const description = 'Know a street, studio or stage behind a song? Tell us about it, or report a mistake on the map.';

export const metadata: Metadata = {
  title,
  description,
  // Place pages link here with ?pin=, which is still this page.
  alternates: { canonical: '/suggest' },
  openGraph: { siteName: 'VerseMap', type: 'website', title, description, url: '/suggest' },
};

export default async function SuggestPage() {
  let pins: PinOption[] = [];
  try {
    pins = (await getPins())
      .map(({ id, name, artist, city }) => ({ id, label: `${name}, ${artist}`, city: city ?? 'Elsewhere' }))
      .sort((a, b) => a.city.localeCompare(b.city) || a.label.localeCompare(b.label));
  } catch (error) {
    // Suggesting a new place works without the list.
    console.error('[Suggest Page Error]:', error);
  }
  return (
    <div className="page grid grid-cols-1 gap-x-16 gap-y-10 pt-10 md:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div>
        <h1 className="title max-w-[14ch] text-[42px] leading-[1.05] md:text-[60px]">{title}</h1>
        <p className="mt-5 max-w-[46ch] text-lg leading-7 text-muted md:text-xl md:leading-8">{description}</p>
        <h2 className="title mt-10 text-[26px] leading-[1.15]">What happens next</h2>
        <p className="mt-3 max-w-[46ch] leading-7 text-muted">
          A person reads every suggestion and checks the address and the story. Only then does it go on the map, so it
          may take a while to appear.
        </p>
      </div>
      <Suspense fallback={<SuggestForm pins={pins} />}>
        <PrefilledForm pins={pins} />
      </Suspense>
    </div>
  );
}
