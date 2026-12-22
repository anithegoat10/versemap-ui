/** A little more than the width of a numbered marker, in pixels. */
const MARKER_GAP = 38;

/** Pixels each marker must move so that no number hides another at this zoom. Stops with room to spare stay put. */
export function separateMarkers(stops: { lat: number; lng: number }[], zoom: number): [x: number, y: number][] {
  const world = 512 * 2 ** zoom;
  const places = stops.map(({ lat, lng }) => {
    const sin = Math.sin((lat * Math.PI) / 180);
    return [(world * lng) / 360, (-world * Math.log((1 + sin) / (1 - sin))) / (4 * Math.PI)];
  });
  const moved = places.map(([x, y]) => [x, y]);
  for (let round = 0; round < 60; round++) {
    let isClear = true;
    for (let a = 0; a < moved.length; a++) {
      for (let b = a + 1; b < moved.length; b++) {
        const dx = moved[b][0] - moved[a][0];
        const dy = moved[b][1] - moved[a][1];
        const gap = Math.hypot(dx, dy);
        if (MARKER_GAP - 0.5 <= gap) continue;
        isClear = false;
        // Two stops on the very same spot part sideways, each pair at its own angle.
        const angle = gap < 0.01 ? a + b - 1 : Math.atan2(dy, dx);
        const push = (MARKER_GAP - gap) / 2;
        moved[a][0] -= Math.cos(angle) * push;
        moved[a][1] -= Math.sin(angle) * push;
        moved[b][0] += Math.cos(angle) * push;
        moved[b][1] += Math.sin(angle) * push;
      }
    }
    if (isClear) break;
  }
  return moved.map(([x, y], index) => [x - places[index][0], y - places[index][1]]);
}
