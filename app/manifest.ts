import type { MetadataRoute } from 'next';

// A blue plaque with a V. Drawn here because an installed app needs an icon of at least 192px, and the favicon has 48.
const ICON = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">' +
    '<path fill="#174A9C" d="M0 0h512v512H0z"/>' +
    '<circle cx="256" cy="256" r="188" fill="none" stroke="#fff" stroke-width="12"/>' +
    '<path fill="none" stroke="#fff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" d="M172 170l84 180 84-180"/>' +
    '</svg>'
)}`;

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'VerseMap',
    short_name: 'VerseMap',
    description: 'Find the studios, streets and stages behind real songs, then plan the walk.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#174A9C',
    background_color: '#FFFFFF',
    icons: [
      { src: ICON, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: ICON, sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
      { src: '/favicon.ico', sizes: '32x32 48x48', type: 'image/x-icon' },
    ],
  };
}
