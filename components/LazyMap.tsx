'use client';

import { useLayoutEffect, useState } from 'react';
import dynamic from 'next/dynamic';

/** Mapbox is large and needs a browser, so it loads only where a map is on screen. */
const PinMap = dynamic(() => import('./PinMap'), { ssr: false });

/**
 * Pages are hidden rather than removed when you leave them, which destroys the map but keeps its markers.
 * On the way back those markers would look for the old map and crash the page, so it starts afresh instead.
 */
export default function LazyMap(props: React.ComponentProps<typeof PinMap>) {
  const [isShown, setIsShown] = useState(false);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only an effect can tell that the page is shown again
    setIsShown(true);
    return () => setIsShown(false);
  }, []);
  return isShown && <PinMap {...props} />;
}
