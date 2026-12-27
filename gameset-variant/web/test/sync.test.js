import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readMeta, writeMeta } from '../src/sync.js';

test('spel zonder code (niet gedeeld) heeft altijd een geldige stand', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.deepEqual(readMeta(undefined), { code: undefined, rev: 0, dirty: true });
  writeMeta({ code: 'BCDF', rev: 3, dirty: false });
  assert.equal(readMeta('BCDF').rev, 3);
  assert.equal(readMeta(undefined).rev, 0);
});
