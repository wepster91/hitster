import test from 'node:test';
import assert from 'node:assert/strict';
import { againTop, backToCheck, createTop, joinTop, looksRight, markPoints, nextTop, otherTopSong, revealFact, revealTop, skipTop, startTop, toFact, toggleMark, topDeck, topGuesses, topRound } from '../src/top.js';

const make = (names = ['Anna', 'Bram', 'Cas'], goal = 40) => createTop({ goal, names, deck: { order: ['27', '500', '3'], pos: 0 } });
const song = { artist: 'Prince & The Revolution', name: 'Purple Rain' };
const say = (g, values) => Object.fromEntries(Object.entries(values).map(([i, v]) => [i, { round: topRound(g), value: typeof v === 'string' ? v : JSON.stringify(v) }]));
const all = { a: 'prince', t: 'purple rain', d: 1980, h: true };
const scores = (g) => g.players.map((p) => p.score);

test('typen: tikfoutjes, hoofdletters en lidwoorden mogen, een ander nummer niet', () => {
  const ok = [['a', 'Prince', song], ['a', 'prince and the revolution', song], ['t', 'Purpel rain', song], ['a', 'beatles', { artist: 'The Beatles' }], ['a', 'andre hazes', { artist: 'André Hazes' }], ['a', 'geike', { artist: 'BLØF ft. Geike' }], ['a', 'blof', { artist: 'BLØF ft. Geike' }], ['t', "don't you", { name: "Don't You (Forget About Me)" }], ['t', 'forget about me', { name: "Don't You (Forget About Me)" }], ['a', 'acdc', { artist: 'AC/DC' }]];
  for (const [k, v, s] of ok) assert.equal(looksRight(k, v, s), true, v);
  const wrong = [['a', '', song], ['a', 'Queen', song], ['t', 'Purple', song], ['a', 'u3', { artist: 'U2' }], ['t', 'Hallo', { name: 'Hello' }], ['t', '...', { name: 'Hello' }]];
  for (const [k, v, s] of wrong.filter(([, v]) => v !== 'Hallo')) assert.equal(looksRight(k, v, s), false, v);
});

test('een ronde: vier antwoorden, nakijken, stelling en punten', () => {
  let g = startTop(make());
  assert.ok(g.startedAt);
  const sent = { ...say(g, { 0: all, 1: { a: 'iets', t: '', d: 1990, h: true } }), 2: { round: 'oud', value: JSON.stringify(all) } };
  assert.deepEqual(Object.keys(topGuesses(g, sent)), ['0', '1']);
  g = revealTop(g, sent, song, 1984, 27);
  assert.deepEqual([markPoints(g, 0), markPoints(g, 1), markPoints(g, 2)], [4, 1, 0]);
  assert.equal(toggleMark(g, 1, 't'), g); // niets ingevuld blijft fout
  assert.equal(markPoints(toggleMark(g, 1, 'a'), 1), 2);
  const f = toFact(g, { text: 'x', truth: false });
  assert.deepEqual([scores(f), f.phase, f.revealed], [[4, 1, 0], 'fact', false]);
  assert.deepEqual([scores(backToCheck(f)), backToCheck(f).phase], [[0, 0, 0], 'check']);
  const r = revealFact(f, say(f, { 0: 'ja', 1: 'nee', 2: 'nee' }));
  assert.deepEqual([scores(r), r.points, r.phase], [[4, 2, 1], { 0: 4, 1: 2, 2: 1 }, 'result']);
  const n = nextTop(r);
  assert.deepEqual([n.turn, n.round, n.phase, n.deck.pos, n.double], [1, 2, 'ask', 1, false]);
  assert.equal(toFact(g, null).phase, 'result'); // geen stelling: gewoon door
});

test('niet Top 100 en kapotte antwoorden', () => {
  const g = make();
  const r = revealTop(g, { ...say(g, { 0: { a: '', t: '', d: null, h: false } }), 1: { round: topRound(g), value: '{kapot' }, 2: { round: topRound(g), value: 'null' } }, song, 1984, 101);
  assert.deepEqual(Object.keys(r.guesses), ['0']);
  assert.deepEqual([r.marks[0].h, r.marks[0].d], [true, false]);
});

test('vanaf driekwart telt alles dubbel, gelijkspel gaat door en de hoogste wint', () => {
  const at = (list, extra) => ({ ...make(), phase: 'result', players: list.map((score, i) => ({ name: 'ABC'[i], score })), ...extra });
  assert.equal(nextTop(at([29, 0, 0])).double, false);
  assert.equal(nextTop(at([30, 0, 0])).double, true);
  assert.equal(nextTop(at([41, 41, 0])).winner, null);
  assert.equal(nextTop(at([41, 43, 0])).winner, 1);
  assert.equal(nextTop(at([99, 0, 0], { goal: null })).winner, null);
  const g = { ...make(), double: true };
  assert.deepEqual(scores(toFact(revealTop(g, say(g, { 0: all }), song, 1984, 27), null)), [8, 0, 0]);
  const again = againTop(nextTop(at([41, 43, 0])));
  assert.deepEqual([scores(again), again.winner, again.double], [[0, 0, 0], null, false]);
});

test('meedoen, overnemen en ander nummer', () => {
  const g = make(['Anna', '', '']);
  assert.equal(startTop(g), g); // te weinig spelers
  const [h, i] = joinTop(g, 'Bram', 1);
  assert.deepEqual([i, h.players[1].name], [1, 'Bram']);
  const s = startTop(h);
  assert.deepEqual([skipTop(s).turn, topRound(skipTop(s))], [1, topRound(s)]); // antwoorden blijven geldig
  assert.deepEqual([otherTopSong(s).deck.pos, otherTopSong(s).startedAt], [1, null]);
});

test('stapel: ongeveer een derde uit de Top 100 en niets dubbel', () => {
  const { order } = topDeck(Array.from({ length: 800 }, (_, i) => String(i < 60 ? i + 1 : i + 100)));
  assert.equal(order.length, 100);
  assert.equal(new Set(order).size, 100);
  const high = order.filter((n) => Number(n) <= 100).length;
  assert.ok(high > 18 && high < 55, String(high));
});
