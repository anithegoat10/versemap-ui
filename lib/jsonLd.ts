import { describeSong } from './pinData';
import { SITE_URL } from './siteUrl';
import type { PinDetails } from './types';

/** What search engines read about a landmark, as schema.org data. Only facts that are also on the page. */
export function buildPlaceJsonLd(pin: PinDetails) {
  const hasAddress = pin.streetAddress || pin.city || pin.country;
  return {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    '@id': `${SITE_URL}/place/${pin.id}`,
    url: `${SITE_URL}/place/${pin.id}`,
    name: pin.name,
    description: pin.story ?? describeSong(pin),
    ...(pin.photoUrl && { image: pin.photoUrl }),
    // A pin for a whole district would claim a precision that we do not have.
    ...(!pin.isApproximate && { geo: { '@type': 'GeoCoordinates', latitude: pin.lat, longitude: pin.lng } }),
    ...(hasAddress && {
      address: {
        '@type': 'PostalAddress',
        ...(pin.streetAddress && { streetAddress: pin.streetAddress }),
        ...(pin.city && { addressLocality: pin.city }),
        ...(pin.country && { addressCountry: pin.country }),
      },
    }),
  };
}

/** Safe inside a script element: a "<" in a story could otherwise end it. */
export function toScript(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
