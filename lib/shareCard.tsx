import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { resizePhoto } from './pinData';
import type { NormalizedPin } from './types';

export const CARD_SIZE = { width: 1200, height: 630 };
const BAND = 366;
const PLAQUE = 268;

const [newsreader, figtree] = await Promise.all(
  ['Newsreader.ttf', 'Figtree.ttf'].map((file) => readFile(join(process.cwd(), 'assets/fonts', file)))
);

interface ShareCard {
  /** Shown edge to edge, like an open gatefold sleeve. A square one is an album cover. */
  pictures: { src: string; isSquare?: boolean }[];
  title: string;
  line: string;
  /** The words on the plaque, the last one large. */
  plaque: { top: string; bottom: string };
}

/** Reads a picture ahead of drawing, because one that fails to load would fail the whole card. */
export async function loadPicture(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

export async function loadPhoto(pin: NormalizedPin): Promise<string | null> {
  return pin.photoUrl ? loadPicture(resizePhoto(pin.photoUrl, 960) ?? pin.photoUrl) : null;
}

export function drawShareCard({ pictures, title, line, plaque }: ShareCard): ImageResponse {
  const squares = pictures.filter((picture) => picture.isSquare).length;
  const wide = (CARD_SIZE.width - squares * BAND) / Math.max(1, pictures.length - squares);
  const isLong = 24 < title.length;
  // With no photo of the place, the plaque takes its half of the band.
  const hasPhoto = squares < pictures.length;
  const plaqueSpot = hasPhoto
    ? { right: 56, bottom: 40 }
    : { left: (CARD_SIZE.width - squares * BAND - PLAQUE) / 2, top: (BAND - PLAQUE) / 2 };
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: '#fff', color: '#17202e', fontFamily: 'Figtree' }}>
        <div style={{ display: 'flex', height: BAND, justifyContent: 'flex-end', background: '#eef2f7' }}>
          {pictures.map(({ src, isSquare }) => (
            // eslint-disable-next-line @next/next/no-img-element -- drawn to a PNG on the server
            <img key={src.slice(-80)} src={src} alt="" width={isSquare ? BAND : wide} height={BAND} style={{ objectFit: 'cover' }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, padding: hasPhoto ? '0 380px 0 56px' : '0 56px' }}>
          <div style={{ display: 'block', lineClamp: 2, fontFamily: 'Newsreader', fontSize: isLong ? 50 : 62, lineHeight: 1.08, letterSpacing: '-0.015em' }}>
            {title}
          </div>
          <div style={{ display: 'block', lineClamp: 1, marginTop: 14, fontSize: 27, color: '#4c5869' }}>{line}</div>
          <div style={{ display: 'flex', marginTop: 16, fontFamily: 'Newsreader', fontSize: 30, color: '#174a9c' }}>VerseMap</div>
        </div>
        <div
          style={{
            position: 'absolute', ...plaqueSpot, width: PLAQUE, height: PLAQUE, padding: 10,
            display: 'flex', borderRadius: PLAQUE, background: '#174a9c', color: '#fff',
          }}
        >
          <div
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: 6,
              border: '3px solid #fff', borderRadius: PLAQUE, padding: '0 26px', textAlign: 'center', fontFamily: 'Newsreader',
            }}
          >
            <div style={{ display: 'block', lineClamp: 3, fontSize: 30, lineHeight: 1.1 }}>{plaque.top}</div>
            {plaque.bottom && <div style={{ display: 'flex', fontSize: 52, lineHeight: 1 }}>{plaque.bottom}</div>}
          </div>
        </div>
      </div>
    ),
    {
      ...CARD_SIZE,
      fonts: [
        { name: 'Newsreader', data: newsreader, weight: 500 },
        { name: 'Figtree', data: figtree, weight: 600 },
      ],
      // The address does not change when a story or photo does, so previews are refreshed daily.
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' },
    }
  );
}
