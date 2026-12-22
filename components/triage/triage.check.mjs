// Self-check for the review queue. Run: node components/triage/triage.check.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mock } from 'node:test';

registerHooks({
  resolve: (specifier, context, next) => next(/^\.{1,2}\/[\w/.]*\w$/.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { REASONS, filterQueue, getDraft, readCoordinates, readEdits, splitStory } = await import('./triage');

const pin = (change) => ({
  id: 1, title: 'Cafe Wha?', artist: 'Bob Dylan', song_title: '', city: 'New York', country: null, neighborhood: null,
  street_address: '115 MacDougal St', lat: 40.73, lng: -74, lyric_quote: 'Short.', visitor_tip: null, visitor_status: null,
  site_status: 'INTACT_PUBLIC', business_status: 'INTACT_PUBLIC', place_image_url: null, scene_tags: [], confidence_score: 9, ...change,
});
const reasons = (change) => REASONS.filter(({ test }) => test(pin(change))).map(({ id }) => id);

assert.deepEqual(readCoordinates('(51.5320, -0.1774)'), { lat: 51.532, lng: -0.1774 });
for (const bad of ['', '0, 0', '51.5', '95, 10', 'north, west']) assert.equal(readCoordinates(bad), null, bad);

assert.deepEqual(reasons({}), ['high', 'story', 'photo']);
assert.deepEqual(reasons({ confidence_score: 8, place_image_url: 'https://a.b/c.jpg', lyric_quote: `${'a'.repeat(300)}\n\n${'b'.repeat(300)}` }), []);
assert.ok(reasons({ visitor_status: 'Closed or demolished' }).includes('closed'));
assert.ok(reasons({ lat: 0, lng: 0 }).includes('position'));

const all = [pin({}), pin({ id: 2, city: null, artist: 'Oasis', title: 'Maine Road' })];
const none = { city: '', artist: '', reason: '', query: '' };
const ids = (filters, failed) => filterQueue(all, { ...none, ...filters }, failed).map(({ id }) => id);
assert.deepEqual(ids({ city: 'No city' }), [2]);
assert.deepEqual(ids({ query: 'wha dylan' }), [1]);
assert.deepEqual(ids({ reason: 'failed' }, ['2']), [2]);

// Only changes are sent. A visitor's source link never reaches the map.
assert.deepEqual(readEdits(pin({}), getDraft(pin({}))), {});
assert.deepEqual(readEdits(pin({}), { ...getDraft(pin({})), coordinates: '40.7, -74' }), { lat: 40.7, lng: -74 });
assert.deepEqual(readEdits(pin({}), { ...getDraft(pin({})), title: ' Cafe Wha ', neighborhood: 'Greenwich Village', city: '' }), {
  title: 'Cafe Wha', neighborhood: 'Greenwich Village', city: '',
});
for (const bad of [{ title: ' ' }, { place_image_url: 'http://a.b/c.jpg' }]) {
  assert.equal(typeof readEdits(pin({}), { ...getDraft(pin({})), ...bad }), 'string');
}
const suggested = pin({ scene_tags: ['community_submission'], lyric_quote: 'He played here.\n\nSource: https://a.b/c' });
assert.deepEqual(splitStory(suggested), { story: 'He played here.', sourceUrl: 'https://a.b/c' });
assert.deepEqual(readEdits(suggested, getDraft(suggested)), { lyric_quote: 'He played here.' });
assert.equal(typeof readEdits(pin({ scene_tags: ['community_submission', 'correction'] }), getDraft(pin({}))), 'string');

// Decisions wait five seconds, can be undone, and are sent one at a time.
mock.timers.enable({ apis: ['setTimeout'] });
globalThis.window = { addEventListener() {}, removeEventListener() {} };
const sent = [];
let status = 200;
globalThis.fetch = async (url, init) => {
  sent.push(`${init.method} ${url}`);
  return new Response('{}', { status });
};
const settle = () => new Promise((resolve) => setImmediate(() => setImmediate(resolve)));
const { decide, queueStore, undo } = await import('./queue');
queueStore.set({ ...queueStore.get(), auth: 'in', pins: all });

decide('approve', [all[0]]);
assert.deepEqual(queueStore.get().decided, [1]);
mock.timers.tick(4900);
assert.equal(undo()?.id, 1);
mock.timers.tick(10000);
await settle();
assert.deepEqual([sent, queueStore.get().decided, queueStore.get().unsaved], [[], [], 0]);

decide('approve', [all[0]]);
decide('reject', [all[1]]);
assert.equal(undo()?.id, 2);
mock.timers.tick(5000);
await settle();
assert.deepEqual([sent, queueStore.get().decided, queueStore.get().unsaved], [['POST /api/admin/pending-pins/1'], [1], 0]);
assert.equal(undo(), null);

// A failed save brings the pin back with its reason.
status = 502;
decide('reject', [all[1]]);
mock.timers.tick(5000);
await settle();
assert.deepEqual([queueStore.get().decided, queueStore.get().unsaved], [[1], 0]);
assert.match(queueStore.get().failures[2], /HTTP 502/);
console.log('Triage checks passed.');
