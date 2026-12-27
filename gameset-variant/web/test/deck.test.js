import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDeck, newDeck, saveDeck } from '../src/deck.js';

test('stapel bevat elke kaart één keer en bewaart de stand', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const nrs = Array.from({ length: 225 }, (_, i) => String(i + 1).padStart(5, '0'));
  const d = newDeck(nrs);
  assert.deepEqual([...d.order].sort(), nrs);
  assert.notDeepEqual(d.order, nrs);
  saveDeck('aaaa0078', { ...d, pos: 7 });
  assert.deepEqual(loadDeck('aaaa0078', nrs), { ...d, pos: 7 });
  assert.equal(loadDeck('aaaa0078', nrs.slice(1)).pos, 0, 'gewijzigde editie begint opnieuw');
});
