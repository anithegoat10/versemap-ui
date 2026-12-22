'use client';

import dynamic from 'next/dynamic';

/** Mapbox is large and needs a browser, so it loads only where a map is on screen. */
export default dynamic(() => import('./PinMap'), { ssr: false });
