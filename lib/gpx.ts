import { describeSong, excerpt, getAddress } from './pinData';
import type { NormalizedPin, PinDetails } from './types';

/** The story, tip and lyrics are there once they have been read. */
export type GuideStop = NormalizedPin & Partial<PinDetails>;

const STORY_LENGTH = 300;

/** Also drops the control characters that XML does not allow at all. */
function escapeXml(text: string): string {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"']/g, (sign) => entities[sign]);
}

/**
 * A GPX 1.1 file: a waypoint for each stop, and a route through them in order.
 * The points are the landmarks' own coordinates. Mapbox's terms do not allow its street line to be stored.
 */
export function buildGpx(name: string, stops: GuideStop[], siteUrl: string): string {
  // The schema fixes the order of these elements.
  const point = (tag: 'wpt' | 'rtept', stop: GuideStop, index: number) => {
    const about = [
      describeSong(stop),
      getAddress(stop).join(', '),
      stop.isApproximate && 'The point marks the neighbourhood, not the exact door.',
      stop.story && excerpt(stop.story, STORY_LENGTH),
      stop.visitorTip && `Before you go: ${stop.visitorTip}`,
    ].filter(Boolean);
    return [
      `  <${tag} lat="${stop.lat}" lon="${stop.lng}">`,
      `    <name>${escapeXml(`${index + 1}. ${stop.name}`)}</name>`,
      ...(tag === 'wpt'
        ? [
            `    <desc>${escapeXml(about.join('\n'))}</desc>`,
            `    <link href="${escapeXml(`${siteUrl}/place/${stop.id}`)}"><text>VerseMap</text></link>`,
          ]
        : []),
      `  </${tag}>`,
    ].join('\n');
  };
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="VerseMap" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">',
    `  <metadata><name>${escapeXml(name)}</name></metadata>`,
    ...stops.map((stop, index) => point('wpt', stop, index)),
    '  <rte>',
    `    <name>${escapeXml(name)}</name>`,
    ...stops.map((stop, index) => point('rtept', stop, index).replace(/^/gm, '  ')),
    '  </rte>',
    '</gpx>',
    '',
  ].join('\n');
}
