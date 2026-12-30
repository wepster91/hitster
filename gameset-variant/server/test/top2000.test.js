import test from 'node:test';
import assert from 'node:assert/strict';
import { artistKeys, factsFor, matchCards, titleKey, topFact, topGameset } from '../src/top2000.js';

const card = (spotify, title, ...artists) => ({ spotify, title, artists });
const row = (pos, title, artist, year = 1980) => ({ pos, title, artist, year, keys: artistKeys(artist) });

test('nummers koppelen: schrijfwijze maakt niet uit, artiest en versie wel', () => {
  assert.equal(titleKey('Heroes (Albumversie)'), titleKey('"Heroes" - 2017 Remaster'));
  const cards = [card('a', 'One - Remastered', 'U2'), card('b', 'Somebody To Love', 'Queen'), card('c', 'Purple Rain', 'Prince'), card('d', 'Islands in the Stream', 'Dolly Parton', 'Kenny Rogers')];
  const got = matchCards([row(1, 'One (Albumversie)', 'Metallica'), row(2, 'Somebody To Love (Live)', 'George Michael & Queen'), row(3, 'Purple Rain', 'Prince & The Revolution'), row(4, 'Islands In The Stream', 'Kenny Rogers & Dolly Parton')], cards);
  assert.deepEqual(got.map((s) => [s.pos, s.card.spotify]), [[3, 'c'], [4, 'd']]);
});

test('de lijst levert genoeg nummers op, elk met jaar en kaart', () => {
  const g = topGameset();
  assert.ok(g.cards.length > 600, `${g.cards.length} nummers`);
  assert.ok(g.cards.filter((c) => Number(c.card_number) <= 100).length > 40);
  assert.equal(new Set(g.cards.map((c) => c.spotify)).size, g.cards.length);
  assert.ok(g.cards.every((c) => g.years[c.spotify] > 1900));
});

test('stellingen over aantallen zitten er hooguit 2 naast en kloppen, ook met samenwerkingen', () => {
  const list = [row(1, 'A', 'Queen'), row(5, 'B', 'Queen & David Bowie'), row(300, 'C', 'Queen'), row(700, 'D', 'Queen'), row(900, 'E', 'Suzan & Freek'), row(901, 'F', 'Suzan & Freek & Snelle'), row(902, 'G', 'Solist')];
  const counts = (s) => factsFor(s, list, list, 2026).filter((f) => / met \d+ nummer/.test(f.text)).map((f) => ({ n: Number(f.text.match(/met (\d+)/)[1]), ...f }));
  for (let i = 0; i < 40; i++)
    for (const [k, total, solo] of [[0, 4, 3], [1, 1, 1], [4, 2, 1], [6, 1, 1]])
      for (const f of counts(list[k])) {
        assert.equal(f.truth, f.n === total, f.text);
        assert.ok(f.n > 0 && Math.abs(f.n - total) <= 2 && (f.truth || f.n !== solo), f.text);
      }
  const best = (s) => factsFor(s, list, list, 2026).find((f) => /hoogst genoteerde/.test(f.text))?.truth;
  assert.deepEqual([best(list[0]), best(list[2]), best(list[3]), best(list[6])], [true, false, undefined, undefined]);
});

test('elk nummer heeft een stelling, ongeveer half waar en half niet waar', () => {
  const facts = topGameset().cards.map((c) => topFact(Number(c.card_number)));
  assert.ok(facts.every((f) => f.text && typeof f.truth === 'boolean'));
  const share = facts.filter((f) => f.truth).length / facts.length;
  assert.ok(share > 0.4 && share < 0.6, String(share));
  assert.equal(topFact(99999), null);
});

test('aanvullen: eigen kaart gaat voor, anders het Spotify-nummer', async () => {
  const { combine } = await import('../src/top2000.js');
  const cards = [{ ...card('a'.repeat(22), 'One', 'U2'), sku: 'aaaa0001', card_number: '7' }, { ...card('b'.repeat(22), 'Andere spelling', 'Queen'), sku: 'aaaa0001', card_number: '8' }];
  const got = combine([row(1, 'One', 'U2'), row(2, 'Lied', 'Zanger'), row(3, 'Titel', 'Queen'), row(4, 'Weg', 'Niemand')], cards, { 1: 'c'.repeat(22), 2: 'd'.repeat(22), 3: 'b'.repeat(22) });
  assert.deepEqual(got.map((s) => [s.pos, s.card.spotify[0], !!s.card.sku]), [[1, 'a', true], [2, 'd', false], [3, 'b', true]]);
});

test('links koppelen op naam, en op plek als titel of artiest klopt', async () => {
  const { assign, trackIds } = await import('../tools/top2000-spotify.js');
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((x) => x.repeat(22));
  assert.deepEqual(trackIds(`https://open.spotify.com/track/${a}\r\nhttps://open.spotify.com/intl-nl/track/${b}?si=1\nspotify:track:${a}`), [a, b, a]);
  const list = [row(1, 'Eerste', 'Ada'), row(2, 'Tweede', 'Bob'), row(3, 'Lied (Live)', 'Cor'), row(4, 'Vierde', 'Dirk')];
  const names = { [a]: { title: 'Tweede - Remaster', artist: 'Bob' }, [b]: { title: 'Eerste', artist: 'Ada' }, [c]: { title: 'Lied', artist: 'Cor' }, [d]: { title: 'Heel iets anders', artist: 'Iemand' } };
  assert.deepEqual(assign(list, [a, b, c, d], names), { 1: b, 2: a, 3: c });
});

test('elk nummer heeft een jaartal en solo of groep, per artiest steeds hetzelfde', () => {
  const g = topGameset();
  const types = {};
  for (const c of g.cards) (types[c.artists[0]] ??= new Set()).add(g.types[c.spotify]);
  assert.deepEqual(Object.entries(types).filter(([, t]) => t.size !== 1 || t.has(undefined)).map(([a]) => a), []);
  assert.deepEqual([[...types['The Beatles']], [...types['Elvis Presley']]], [['group'], ['solo']]);
});

test('het jaartal van een Hitster-kaart gaat voor dat van NPO', async () => {
  const { knownYear } = await import('../src/gamesets.js');
  const g = topGameset();
  const cards = g.cards.filter((c) => c.hitster && knownYear(c.spotify));
  assert.ok(cards.length > 600);
  assert.deepEqual(cards.filter((c) => g.years[c.spotify] !== knownYear(c.spotify)), []);
  const song = g.cards.find((c) => c.title === 'Stand By Me' && /Ben E/.test(c.artists[0]));
  assert.equal(g.years[song.spotify], 1961);
});

test('vergelijken: dichtbij in de lijst, zelfde kant van de Top 100 en 2 tot 7 jaar verschil', () => {
  const g = topGameset();
  const all = g.cards.map((c) => ({ ...row(Number(c.card_number), c.title, c.artists[0], g.years[c.spotify]) }));
  const find = (rest) => all.find((s) => rest === `${s.title} van ${s.artist}.`);
  for (const song of all)
    for (const f of factsFor(song, all, all, 2026).filter((x) => !x.own)) {
      const higher = f.text.match(/hoger dan (.*)$/);
      const older = f.text.match(/ouder dan (.*)$/);
      const o = (higher || older) && find((higher || older)[1]);
      if (!o) continue;
      if (higher) {
        assert.equal(f.truth, song.pos < o.pos, f.text);
        assert.ok(Math.abs(song.pos - o.pos) <= 200 && song.pos <= 100 === o.pos <= 100, f.text);
      } else {
        assert.equal(f.truth, song.year < o.year, f.text);
        assert.ok(Math.abs(song.year - o.year) <= 7, f.text);
        assert.deepEqual(f.other, { title: o.title, artist: o.artist, year: o.year });
      }
    }
});
