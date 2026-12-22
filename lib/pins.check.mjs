// Self-check for the pin rules that decide what a visitor sees. Run: node lib/pins.check.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app imports without file extensions. Node needs them.
registerHooks({
  resolve: (specifier, context, next) => next(/^\.\/\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { addPinRow, describeVisitorStatus, normalizeDatabaseRow, resizePhoto } = await import('./pinData');
const { separateMarkers } = await import('./mapLayout');
const { buildStraightLegs, calculateTotalRouteDistanceKm, describeLeg, readDirectionsLegs } = await import('./routing');
const { readTripLink } = await import('./trip');
const { listAllTrails, resolveTrail } = await import('./curatedTrails');
const { filterPins, listTrails, orderStops } = await import('./discover');

let nextId = 0;
const row = (change) => ({
  id: String(++nextId), title: 'Abbey Road Studios', artist: 'The Beatles', song_title: 'Something',
  category: 'HISTORIC_VENUE', lat: 51.532, lng: -0.1774, ...change,
});
const count = (...rows) => rows.reduce(addPinRow, []).length;

// Repeats of one place are shown once.
assert.equal(count(row({}), row({ lat: 51.5335 })), 1);
const cover = { artist: 'Bob Dylan', category: 'ALBUM_COVER', song_title: "Blowin' in the Wind", lat: 40.7323, lng: -74.0017 };
assert.equal(
  count(
    row({ ...cover, title: "The Freewheelin' Bob Dylan Album Cover Site" }),
    row({ ...cover, title: "Jones Street & West 4th Street (The Freewheelin' Bob Dylan Album Cover)" }),
    row({ ...cover, title: 'Corner of Jones St and W 4th St' })
  ),
  1
);
// Different places next to each other are all kept, even with the same song.
assert.equal(count(row({}), row({ title: 'Abbey Road Crossing' })), 2);
assert.equal(count(row({}), row({ title: 'Abbey Road Studios Plaque', category: 'PLAQUE_TRIBUTE' })), 2);
assert.equal(count(row({}), row({ title: 'Abbey Road Studios', artist: 'Pink Floyd' })), 2);
assert.equal(count(row({ title: 'Bourbon Street Jazz Club', artist: 'Louis Armstrong' })), 1);
// Rows without a location never reach the map.
assert.equal(count(row({ lat: null })), 0);

// No database value is ever shown raw, and rows from before migration 002 still read well.
assert.equal(describeVisitorStatus({ site_status: 'INTACT_PUBLIC' }), 'Open to visit');
assert.equal(describeVisitorStatus({ visitor_status: 'SOME_NEW_VALUE' }), 'Some new value');
assert.equal(describeVisitorStatus({ visitor_status: 'Open daily', site_status: 'INTACT_PUBLIC' }), 'Open daily');
const old = normalizeDatabaseRow(row({}));
assert.deepEqual([old.city, old.photoUrl, old.visitorTip, old.story], ['London', null, null, null]);

assert.equal(resizePhoto('https://example.com/a.jpg', 960), null);
assert.equal(
  resizePhoto('https://upload.wikimedia.org/wikipedia/commons/a/ab/Hall.jpg', 960),
  'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Hall.jpg/960px-Hall.jpg'
);

const pins = [51.5, 51.52, 51.51].map((lat, index) =>
  normalizeDatabaseRow(row({ title: `Stop ${index}`, lat, lng: -0.1, scene_tags: ['Swinging London'] }))
);
assert.deepEqual(orderStops(pins).map((pin) => pin.lat), [51.5, 51.51, 51.52]);
// Walking order is the shortest there is: compare with every possible order of seven stops.
const permute = (list) => (list.length < 2 ? [list] : list.flatMap((item, i) => permute(list.toSpliced(i, 1)).map((rest) => [item, ...rest])));
for (let round = 1; round <= 5; round++) {
  const stops = Array.from({ length: 7 }, (_, i) => ({ lat: 40.7 + ((i * 37 * round) % 23) / 500, lng: -74 + ((i * 53 + round * 7) % 29) / 500 }));
  const shortest = Math.min(...permute(stops).map(calculateTotalRouteDistanceKm));
  assert.ok(Math.abs(calculateTotalRouteDistanceKm(orderStops(stops)) - shortest) < 1e-9);
  assert.equal(orderStops(stops, stops[3])[0], stops[3]);
}
assert.equal(orderStops(Array.from({ length: 20 }, (_, i) => ({ lat: 40 + i / 100, lng: -74 }))).length, 20);

// Numbers on the map never cover each other, even for stops on the same doorstep.
const doorsteps = [[40.730084, -74.0005579], [40.7296999, -74.0004881], [40.728369, -73.9991763], [40.730084, -74.0005579]].map(([lat, lng]) => ({ lat, lng }));
for (const zoom of [11, 13, 15, 18]) {
  const scale = (512 * 2 ** zoom) / 360;
  const spots = separateMarkers(doorsteps, zoom).map(([x, y], i) => [doorsteps[i].lng * scale + x, (-doorsteps[i].lat * scale) / Math.cos(0.7109) + y]);
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => assert.ok(36 < Math.hypot(a[0] - b[0], a[1] - b[1]))));
}
assert.deepEqual(separateMarkers([{ lat: 40, lng: -74 }, { lat: 41, lng: -74 }], 12).map(([x, y]) => [Math.abs(x), Math.abs(y)]), [[0, 0], [0, 0]]);

assert.deepEqual(listTrails(pins).map((trail) => trail.slug), ['swinging-london']);
// A curated trail keeps its own order, takes its stops from the live pins and survives a deleted one.
const [first, second, third] = pins;
const draft = {
  slug: 'swinging-london', title: 'Curated', years: '1967', description: '',
  stops: [third, first, { id: 'gone' }, second].map(({ id }) => ({ id, transition: `To ${id}` })),
};
const curated = resolveTrail(draft, pins);
assert.deepEqual(curated.stops, [third, first, second]);
// The line after a missing stop would describe the way from it, so it is left out.
assert.deepEqual(curated.transitions, { [third.id]: `To ${third.id}`, [first.id]: `To ${first.id}` });
assert.equal(resolveTrail(draft, [first, second]), null);
assert.deepEqual(listAllTrails(pins, [draft]).map((trail) => trail.title), ['Curated']);
const none = { city: '', artist: '', category: '', era: '', decade: '', years: '', query: '' };
assert.equal(filterPins(pins, { ...none, city: 'london' }).length, 3);
assert.equal(filterPins(pins, { ...none, city: 'United Kingdom', query: 'stop 1' }).length, 1);
assert.equal(filterPins(pins, { ...none, era: 'laurel-canyon' }).length, 0);

// Stories are searched by the database, and count together with the words on the pin itself.
assert.equal(filterPins(pins, { ...none, query: 'stop methodist' }).length, 0);
assert.deepEqual(filterPins(pins, { ...none, query: 'stop methodist' }, { methodist: [pins[1].id] }), [pins[1]]);

// Every pair of stops gets one leg, with its steps joined into one line.
const step = (...coordinates) => ({ geometry: { coordinates } });
const legs = readDirectionsLegs({
  routes: [{ legs: [{ distance: 1230, duration: 900, steps: [step([0, 1], [0, 2]), step([0, 2], [0, 3])] }, { distance: 10, duration: 8, steps: [step([0, 3])] }] }],
});
assert.deepEqual(legs.map((leg) => describeLeg(leg, 'WALKING')), ['1.2 km, 15 min on foot', 'Next door']);
assert.deepEqual(legs[0].line, [[0, 1], [0, 2], [0, 2], [0, 3]]);
assert.equal(readDirectionsLegs({ code: 'NoRoute', routes: [] }), null);
assert.equal(buildStraightLegs(pins, 'WALKING').length, pins.length - 1);

// A shared link keeps its order, and drops repeats and anything that is not an id.
const [idA, idB] = ['40a68c10-43a5-4580-ad37-2ad64a0cddbe', '5227e254-0a35-40c9-ad07-395e11261d4c'];
assert.deepEqual(readTripLink(`${idB},${idA},${idB},<script>,`), [idB, idA]);
assert.deepEqual(readTripLink(''), []);

console.log('Pin rules: all checks passed.');
