import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ID = 'TestTestTestTestTest22'; // bestaat niet, dus nooit nagekeken
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'hitster-'));

test('gamesets, jaar opzoeken, bewaren en handmatig verbeteren', async () => {
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    if (String(url).includes('itunes'))
      return new Response(JSON.stringify({ results: [{ artistName: 'Five', trackName: "Got the Feelin'", releaseDate: '1998-06-08T00:00:00Z' }] }));
    return new Response('', { status: 404 });
  };
  const g = await import('../src/gamesets.js');
  assert.ok(g.listGamesets().some((x) => x.sku === 'aaaa0078' && x.count === 225));
  assert.equal(g.getGameset('../../package'), null);
  assert.equal(g.getGameset('aaaa9999'), null);

  assert.equal((await g.yearFor(ID, "Got the Feelin'", 'Five')).year, 1998);
  const before = calls;
  assert.equal((await g.yearFor(ID, 'x', 'y')).year, 1998);
  assert.equal(calls, before, 'bekend jaar wordt niet opnieuw opgezocht');

  assert.equal(g.storeYears([{ id: ID, year: 1997, source: 'Manual', edited: true }, { id: 'fout', year: 2000 }, { id: ID, year: 'x' }]), 1);
  assert.equal((await g.yearFor(ID)).year, 1997);
  assert.equal(g.storeYears([{ id: ID, year: 2011, source: 'Spotify' }]), 0, 'automatisch jaar overschrijft handmatig jaar niet');

  const V = '79O0nzD3RmRExfkBIdVrT5'; // aaaa0063 / 00001, nagekeken
  for (const sku of ['aaaa0001', 'aaaa0063']) {
    const s = g.getGameset(sku);
    assert.ok(s.cards.every((c) => s.years[c.spotify]), `${sku}: elk kaartje heeft een jaar`);
  }
  assert.equal(g.storeYears([{ id: V, year: 2005, source: 'Spotify' }]), 0, 'oude lijst overschrijft nagekeken jaar niet');
  assert.equal(g.getGameset('aaaa0063').years[V], 1983);
  assert.equal(g.storeYears([{ id: V, year: 1984, source: 'Manual', edited: true }]), 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'years.json'), 'utf8'))[ID].year, 1997);
});
