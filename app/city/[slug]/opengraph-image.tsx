import { ImageResponse } from 'next/og';
import { getPins } from '../../../lib/cachedPins';
import { buildCityGuide, listNames, loadCardFonts, loadCardPicture } from '../../../lib/editorial-hubs';

export const alt = 'VerseMap city guide: the city, its music landmarks and a photo of one of them';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function CityCard({ params }: { params: Promise<{ slug: string }> }) {
  const guide = buildCityGuide(await getPins(), (await params).slug);
  if (!guide) return new Response('City not found', { status: 404 });
  const { city, pins, artists, years } = guide;

  const facts = [`${pins.length} music ${pins.length === 1 ? 'landmark' : 'landmarks'}`, years].filter(Boolean).join(', ');
  const names = listNames(artists.map((artist) => artist.name));
  const [fonts, picture] = await Promise.all([
    loadCardFonts(`VerseMap${city.name}${facts}${names}`),
    loadCardPicture(city.cover),
  ]);

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#ffffff', color: '#17202e', fontFamily: 'Figtree' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: picture ? 660 : 1200, padding: 64 }}>
          <div style={{ display: 'flex', fontFamily: 'Newsreader', fontSize: 40, color: '#174a9c' }}>VerseMap</div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontFamily: 'Newsreader', fontSize: city.name.length <= 11 ? 108 : 76, lineHeight: 1, letterSpacing: '-0.015em' }}>
              {city.name}
            </div>
            <div style={{ display: 'flex', marginTop: 32, fontSize: 32 }}>{facts}</div>
            <div style={{ display: 'flex', marginTop: 12, fontSize: 28, lineHeight: 1.35, color: '#4c5869', textWrap: 'balance' }}>{names}</div>
          </div>
        </div>
        {picture && (
          // eslint-disable-next-line jsx-a11y/alt-text -- drawn into a PNG, never sent as HTML
          <img src={picture} width={540} height={630} style={{ objectFit: 'cover' }} />
        )}
      </div>
    ),
    { ...size, fonts }
  );
}
