import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAT_CARDS, BEAT_CATS, NEW_YEAR } from '../src/beat-cards.js';
import { HAND, again, pickers, skipJury, beatRound, chooseBest, createBeat, isFree, joinBeat, judged, nextRound, otherSong, picksOf, setPick, showCards } from '../src/beat.js';
import { setScore } from '../src/edit.js';

const make = (n = 3, more = {}) => createBeat({ sku: 'own', goal: 3, names: Array(n).fill(''), deck: { order: ['1', '2'], pos: 0 }, ...more });
const all = (g) => g.players.flatMap((p) => p.hand);

test('kaartjes: 200 unieke, elk in een bestaande categorie', () => {
  assert.equal(BEAT_CARDS.length, 200);
  assert.equal(new Set(BEAT_CARDS.map((c) => c[1])).size, 200);
  assert.ok(BEAT_CARDS.every(([c]) => BEAT_CATS[c]));
});

test('uitdelen: 7 verschillende kaartjes, oud en nieuw kan eruit', () => {
  const g = make(10, { newYear: false });
  assert.equal(new Set(all(g)).size, 70);
  assert.ok(g.pile.order.length === 175 && g.pile.order.every((c) => BEAT_CARDS[c][0] !== NEW_YEAR));
});

test('kiezen: alleen uit eigen hand, niet door de jury, en alleen voor deze ronde', () => {
  const g = make();
  const [a, b] = [g.players[1].hand[0], g.players[2].hand[0]];
  assert.equal(setPick(g, 0, g.players[0].hand[0]), g);
  assert.equal(setPick(g, 1, b), g);
  const sent = { 1: { round: beatRound(g), value: String(a) }, 2: { round: 'oud', value: String(b) }, 0: { round: beatRound(g), value: String(g.players[0].hand[0]) } };
  assert.deepEqual(picksOf(g, sent), { 1: a });
  assert.deepEqual(picksOf(setPick(g, 2, b), sent), { 1: a, 2: b });
  assert.deepEqual(picksOf(otherSong(g), sent), {});
  assert.equal(showCards(g, {}), g);
});

test('ronde: jury kiest, winnaar krijgt een punt en iedereen heeft weer 7 kaartjes', () => {
  let g = make();
  g = setPick(setPick(g, 1, g.players[1].hand[0]), 2, g.players[2].hand[3]);
  const played = [g.picks[1], g.picks[2]];
  g = showCards(g);
  assert.deepEqual([...g.shown].sort(), [1, 2]);
  assert.equal(judged(g, { 0: { round: beatRound(g), value: '2' } }), 2);
  assert.equal(judged(g, { 0: { round: beatRound(g), value: '0' } }), null);
  assert.equal(judged(g, { 1: { round: beatRound(g), value: '1' } }), null);
  assert.equal(chooseBest(g, 0), g);
  const done = chooseBest(chooseBest(g, 1), 2);
  const next = nextRound(done);
  assert.deepEqual([next.players.map((p) => p.score), next.turn, next.phase, next.deck.pos, next.winner], [[0, 0, 1], 1, 'choose', 1, null]);
  assert.ok(next.players.every((p) => p.hand.length === HAND) && new Set(all(next)).size === 21);
  assert.ok(played.every((c) => !all(next).includes(c)));
  assert.equal(next.undo.phase, 'result');
  assert.equal(done.undo.phase, 'choose');
});

test('lang spel: gespeelde kaartjes komen terug, nooit dubbel; doel bereikt is winnaar', () => {
  let g = make(10, { goal: null });
  for (let r = 0; r < 200; r++) {
    for (let i = 0; i < 10; i++) if (i !== g.turn) g = setPick(g, i, g.players[i].hand[0]);
    g = showCards(g);
    g = nextRound(chooseBest(g, g.shown[0]));
    assert.equal(new Set(all(g)).size, 70);
  }
  assert.ok(JSON.stringify(g).length < 50_000);
  let w = setScore(make(), 1, 2);
  w = nextRound(chooseBest(showCards(setPick(w, 1, w.players[1].hand[0])), 1));
  assert.equal(w.winner, 1);
});

test('meedoen: vrije plek krijgt een naam, een nieuwe speler sluit aan met 7 eigen kaartjes', () => {
  const g = make(3, { names: ['Anna', '', ''] });
  assert.deepEqual(g.players.map(isFree), [false, true, true]);
  const [a, seat] = joinBeat(g, ' Bram ', 1);
  assert.deepEqual([a.players[1].name, seat, a.players[1].hand], ['Bram', 1, g.players[1].hand]);
  assert.throws(() => joinBeat(a, 'Cas', 1), /bezet/);
  assert.throws(() => joinBeat(a, 'anna'), /in gebruik/);
  let [b, i] = joinBeat(showCards(setPick(a, 1, a.players[1].hand[0])), 'Cas');
  assert.deepEqual([i, b.players.length, b.undo.players.length, new Set(all(b)).size], [3, 4, 4, 28]);
  b = nextRound(chooseBest(b, 1));
  assert.ok(b.players.every((p) => p.hand.length === HAND) && new Set(all(b)).size === 28);
  for (let n = 4; n < 10; n++) [b] = joinBeat(b, `N${n}`);
  assert.throws(() => joinBeat(b, 'Te veel'), /al 10/);
});

test('zonder gedeeld toestel: vrije plekken doen niet mee en worden nooit jury', () => {
  let g = make(3, { lead: true });
  [g] = joinBeat(g, 'Bram', 1); // wie als eerste meedoet, wordt de jury
  assert.equal(g.turn, 1);
  assert.deepEqual(pickers(g), []);
  [g] = joinBeat(g, 'Anna');
  [g] = joinBeat(g, 'Cas');
  assert.deepEqual([g.turn, pickers(g)], [1, [3, 4]]);
  g = nextRound(chooseBest(showCards(setPick(setPick(g, 3, g.players[3].hand[0]), 4, g.players[4].hand[0])), 3));
  assert.equal(g.turn, 3);
  const over = skipJury(g);
  assert.deepEqual([over.turn, over.phase, over.deck.pos, over.round], [4, 'choose', g.deck.pos, g.round + 1]);
  assert.equal(skipJury(over).turn, 1);
});

test('nog een keer: zelfde spelers en instellingen, stand op nul', () => {
  const g = { ...make(3, { names: ['A', 'B', 'C'], lead: true, newYear: false }), code: 'BBBB' };
  assert.equal(again(g), g);
  const won = { ...g, winner: 2, players: g.players.map((p) => ({ ...p, score: 3 })) };
  const n = again(won);
  assert.deepEqual([n.code, n.lead, n.newYear, n.winner, n.players.map((p) => [p.name, p.score])], ['BBBB', true, false, null, [['A', 0], ['B', 0], ['C', 0]]]);
  assert.notEqual(n.id, g.id);
});
