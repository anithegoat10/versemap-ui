// Self-check for the pin rules that decide what a visitor sees. Run: node lib/pins.check.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app imports without file extensions. Node needs them.
registerHooks({
  resolve: (specifier, context, next) => next(/^\.\/\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { addPinRow, describeVisitorStatus, normalizeDatabaseRow, resizePhoto } = await import('./pinData');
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
assert.deepEqual(listTrails(pins).map((trail) => trail.slug), ['swinging-london']);
const none = { city: '', artist: '', category: '', era: '', query: '' };
assert.equal(filterPins(pins, { ...none, city: 'london' }).length, 3);
assert.equal(filterPins(pins, { ...none, city: 'United Kingdom', query: 'stop 1' }).length, 1);
assert.equal(filterPins(pins, { ...none, era: 'laurel-canyon' }).length, 0);

console.log('Pin rules: all checks passed.');
