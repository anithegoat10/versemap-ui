import { getPin } from '../../../lib/cachedPins';
import { describeSong } from '../../../lib/pinData';
import { CARD_SIZE, drawShareCard, loadPhoto, loadPicture } from '../../../lib/shareCard';

export const alt = 'The landmark, the record it belongs to and a blue plaque with the artist and year';
export const size = CARD_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const pin = await getPin((await params).id);
  if (!pin) return new Response('Landmark not found', { status: 404 });
  const [photo, cover] = await Promise.all([loadPhoto(pin), loadPicture(pin.coverUrl)]);
  return drawShareCard({
    pictures: [...(photo ? [{ src: photo }] : []), ...(cover ? [{ src: cover, isSquare: true }] : [])],
    title: pin.name,
    line: [describeSong({ ...pin, releaseYear: null }), pin.city].filter(Boolean).join(', '),
    plaque: { top: pin.artist, bottom: pin.releaseYear ? String(pin.releaseYear) : '' },
  });
}
