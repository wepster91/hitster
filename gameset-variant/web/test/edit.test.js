import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giveCard, inRound, removeCard, setScore, setTokens, setTurn, toggleCross } from '../src/edit.js';
import { createGame, dealStart } from '../src/game.js';

const c = (n, year) => ({ n, year });
const cardOf = (n) => (n === '3' ? null : c(n, 1900 + Number(n)));
const nrs = ['1', '2', '3', '4', '5'];
const make = (mode, extra = {}) => ({ ...createGame({ sku: 'aaaa0001', mode, goal: 3, names: ['A', 'B'], deck: { order: nrs, pos: 0 } }), ...extra });
const classic = () => dealStart(make('timeline'), [c('a', 1950), c('b', 1960)], { order: nrs, pos: 0 });

test('tokens: tussen 0 en 5, ook midden in een ronde', () => {
  const g = { ...classic(), revealed: true };
  assert.equal(setTokens(g, 1, 3).players[1].tokens, 3);
  assert.equal(setTokens(g, 1, 6), g);
  assert.equal(setTokens(g, 1, -1), g);
  assert.deepEqual(setTokens(g, 1, 3).undo, { ...g, undo: null });
});

test('kaart erbij en weg, met winnaar', () => {
  let g = { ...classic(), slot: 1 };
  g = giveCard(g, 0, cardOf);
  assert.deepEqual([g.players[0].timeline.map((x) => x.n), g.deck.order, g.slot, g.winner], [['2', 'a'], ['1', '3', '4', '5'], null, null]);
  g = giveCard(g, 0, cardOf); // kaart 3 heeft geen jaartal
  assert.deepEqual([g.players[0].timeline.map((x) => x.n), g.winner], [['2', '4', 'a'], 0]);
  g = removeCard(g, 0, '4');
  assert.deepEqual([g.players[0].timeline.length, g.winner], [2, null]);
  assert.equal(removeCard(g, 1, 'b'), g, 'laatste kaart blijft');
  for (const busy of [{ revealed: true }, { betting: true }, { tries: [{ player: 0 }] }]) {
    const b = { ...classic(), ...busy };
    assert.ok(inRound(b));
    assert.equal(giveCard(b, 0, cardOf), b);
    assert.equal(setTurn(b, 1), b);
  }
  const empty = { ...classic(), deck: { order: ['1'], pos: 0 } };
  assert.equal(giveCard(empty, 0, cardOf), empty);
});

test('beurt geven, ook met een eigen stapel per tijdperk', () => {
  const g = classic();
  const skipping = { ...g, slot: 0, players: g.players.map((p) => ({ ...p, skips: true })) };
  const t = setTurn(skipping, 1);
  assert.deepEqual([t.turn, t.slot, t.players[1].skips, t.players[0].skips], [1, null, undefined, true]);
  const decks = { vinyl: { order: ['1', '2'], pos: 0 }, cd: { order: ['4', '5'], pos: 0 } };
  let e = { ...createGame({ sku: 'x', mode: 'generations', goal: 5, names: ['', ''], eras: ['vinyl', 'cd'], decks }), dealt: true };
  e = { ...e, players: e.players.map((p, i) => ({ ...p, timeline: [c(`s${i}`, 1950)] })) };
  const other = giveCard(e, 1, cardOf); // stapel die niet in beeld is: bovenste kaart
  assert.deepEqual([other.players[1].timeline.map((x) => x.n), other.decks.cd.order, other.deck.order], [['4', 's1'], ['5'], ['1', '2']]);
  const own = giveCard(e, 0, cardOf);
  assert.deepEqual([own.deck.order, own.decks.vinyl.order], [['1'], ['1']]);
  assert.deepEqual(setTurn(own, 1).deck.order, ['4', '5']);
  assert.deepEqual(setTurn(setTurn(own, 1), 0).deck.order, ['1']);
});

test('punten en kruisjes', () => {
  let g = make('guess');
  g = setScore(g, 1, 3);
  assert.equal(g.winner, 1);
  assert.equal(setScore(g, 1, 2).winner, null);
  assert.equal(setScore(g, 0, -1), g);
  let b = make('bingo', { goal: 1 });
  for (const i of [0, 1, 2, 3, 4]) b = toggleCross(b, 0, i);
  assert.equal(b.winner, 0);
  assert.equal(toggleCross(b, 0, 4).winner, null);
  const duel = { ...b, winner: null, duel: [0, 1], players: b.players.map((p) => ({ ...p, crosses: [0, 1, 2, 3, 4] })) };
  assert.deepEqual([toggleCross(duel, 0, 9).winner, toggleCross(duel, 0, 9).duel], [null, [0, 1]]);
  assert.deepEqual([toggleCross(duel, 0, 0).winner, toggleCross(duel, 0, 0).duel], [1, null]);
  const asking = { ...b, winner: null, cat: 'solo' };
  assert.equal(toggleCross(asking, 0, 7), asking);
});
