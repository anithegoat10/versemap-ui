import { getPins } from '../../../lib/cachedPins';
import { listAllTrails } from '../../../lib/curatedTrails';
import { CARD_SIZE, drawShareCard, loadPhoto } from '../../../lib/shareCard';

const PHOTOS = 3;

export const alt = 'Photos of stops on the trail and a blue plaque with the number of stops';
export const size = CARD_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const trail = listAllTrails(await getPins()).find((option) => option.slug === slug);
  if (!trail) return new Response('Trail not found', { status: 404 });
  // Two stops can share one photo.
  const byPhoto = new Map(trail.stops.filter((stop) => stop.photoUrl).map((stop) => [stop.photoUrl, stop]));
  const photos = await Promise.all([...byPhoto.values()].slice(0, PHOTOS).map(loadPhoto));
  return drawShareCard({
    pictures: photos.filter((src) => src !== null).map((src) => ({ src })),
    title: trail.title,
    line: ['A listening trail', trail.years].filter(Boolean).join(', '),
    plaque: { top: 'Stops', bottom: String(trail.stops.length) },
  });
}
