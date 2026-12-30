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

test('stellingen over aantallen en plekken kloppen, ook met samenwerkingen', () => {
  const list = [row(1, 'A', 'Queen'), row(5, 'B', 'Queen & David Bowie'), row(300, 'C', 'Queen'), row(700, 'D', 'Queen')];
  const says = (s) => Object.fromEntries(factsFor(s, list, list, 2026).map((f) => [f.text, f.truth]));
  const c = says(list[2]);
  assert.equal(c['Queen heeft dit jaar minstens 3 nummers in de Top 2000.'], true);
  assert.equal(c['Queen heeft dit jaar minstens 5 nummers in de Top 2000.'], false);
  assert.equal(c['Dit is het hoogst genoteerde nummer van Queen.'], false);
  assert.equal(says(list[0])['Dit is het hoogst genoteerde nummer van Queen.'], true);
});

test('elk nummer heeft een stelling, ongeveer half waar en half niet waar', () => {
  const facts = topGameset().cards.map((c) => topFact(Number(c.card_number)));
  assert.ok(facts.every((f) => f.text && typeof f.truth === 'boolean'));
  const share = facts.filter((f) => f.truth).length / facts.length;
  assert.ok(share > 0.4 && share < 0.6, String(share));
  assert.equal(topFact(99999), null);
});
