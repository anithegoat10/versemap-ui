// Self-check for what visitors may send. Run: node app/suggest/suggestion.check.mjs
import assert from 'node:assert/strict';
import { readSuggestion } from './suggestion.ts';

const good = {
  type: 'landmark', place: ' Cafe   Wha? ', category: 'HISTORIC_VENUE', artist: 'Bob Dylan', song: 'Song to Woody',
  city: 'New York', address: '115 MacDougal St', why: 'He played his first set here in 1961.', sourceUrl: '',
};
const fieldsOf = (change) => Object.keys(readSuggestion({ ...good, ...change }).fields ?? {});

assert.equal(readSuggestion(good).value.place, 'Cafe Wha?');
assert.deepEqual(fieldsOf({}), []);
assert.deepEqual(fieldsOf({ place: '  ', address: 7, category: 'toString' }).sort(), ['address', 'category', 'place']);
assert.deepEqual(fieldsOf({ why: 'Too short' }), ['why']);
assert.deepEqual(fieldsOf({ why: 'a'.repeat(3001), artist: 'b'.repeat(121) }).sort(), ['artist', 'why']);
for (const sourceUrl of ['javascript:alert(1)', 'example.com', 'https://', 'https://a b']) {
  assert.deepEqual(fieldsOf({ sourceUrl }), ['sourceUrl'], sourceUrl);
}
assert.deepEqual(fieldsOf({ sourceUrl: 'https://example.com/a?b=c' }), []);
assert.deepEqual(fieldsOf({ type: 'correction', pinId: 'nope' }), ['pinId']);
assert.deepEqual(Object.keys(readSuggestion({ ...good, type: 'correction', pinId: crypto.randomUUID() }).value), ['type', 'pinId', 'why', 'sourceUrl']);
for (const junk of [null, 'text', [], 4]) assert.ok(readSuggestion(junk).fields);
console.log('Suggestion checks passed.');
