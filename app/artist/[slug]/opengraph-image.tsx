import { ImageResponse } from 'next/og';
import { getPins } from '../../../lib/cachedPins';
import { buildArtistDossier, listNames, loadCardFonts, loadCardPicture } from '../../../lib/editorial-hubs';

export const alt = 'VerseMap artist page: a blue plaque with the artist and the number of places on the map';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** A blue plaque on the wall, over a photo of one of the places. */
export default async function ArtistCard({ params }: { params: Promise<{ slug: string }> }) {
  const dossier = buildArtistDossier(await getPins(), (await params).slug);
  if (!dossier) return new Response('Artist not found', { status: 404 });
  const { name, pins, lead, years, cities } = dossier;

  const count = `${pins.length} ${pins.length === 1 ? 'place' : 'places'} on the map`;
  const where = listNames(cities.map((city) => city.name));
  const [fonts, picture] = await Promise.all([
    loadCardFonts(`VerseMap${name}${count}${years ?? ''}${where}`),
    loadCardPicture(lead),
  ]);

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#eef2f7', color: '#17202e', fontFamily: 'Figtree' }}>
        {picture && (
          // eslint-disable-next-line jsx-a11y/alt-text -- drawn into a PNG, never sent as HTML
          <img src={picture} width={600} height={630} style={{ position: 'absolute', right: 0, top: 0, objectFit: 'cover' }} />
        )}
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            left: picture ? 190 : 325,
            top: 40,
            width: 550,
            height: 550,
            padding: 16,
            borderRadius: 275,
            background: '#174a9c',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              height: '100%',
              padding: '0 56px',
              borderRadius: 259,
              border: '5px solid #ffffff',
              color: '#ffffff',
              textAlign: 'center',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', fontFamily: 'Newsreader', fontSize: name.length <= 12 ? 76 : 58, lineHeight: 1.05 }}>
              {name}
            </div>
            <div style={{ display: 'flex', marginTop: 24, fontSize: 30 }}>{count}</div>
            {years && <div style={{ display: 'flex', marginTop: 8, fontSize: 30 }}>{years}</div>}
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16, fontSize: 24, lineHeight: 1.35, textWrap: 'balance' }}>{where}</div>
          </div>
        </div>
        <div style={{ display: 'flex', position: 'absolute', left: 48, top: 36, fontFamily: 'Newsreader', fontSize: 40, color: '#174a9c' }}>
          VerseMap
        </div>
      </div>
    ),
    { ...size, fonts }
  );
}
