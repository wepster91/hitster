import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CARDS, againRisk, cardsLeft, createRisk, discard, discardSpots, flip, guess, guessers, joinRisk, keep, nextRisk, skipRisk, starter, take, topOf, valuesFor } from '../src/risk.js';

/** Spel met deze kaarten bovenop. */
const make = (first, names = ['Anna', 'Bram', 'Cas']) => createRisk({ names, cards: [...first, ...ALL_CARDS.filter((n) => !first.includes(n))] });
const scores = (g) => g.players.map((p) => p.score);

test('50 oneven kaarten, 16 per ronde, 2 blijven over', () => {
  const g = createRisk({ names: ['A', 'B'] });
  assert.deepEqual([ALL_CARDS.length, ALL_CARDS[0], ALL_CARDS.at(-1), cardsLeft(g), g.rest.length], [50, 1, 99, 16, 34]);
});

test('houden: daarna alleen hoger', () => {
  let g = keep(flip(make([47, 5, 7, 21, 49])));
  assert.deepEqual([topOf(g.players[0]), g.turn, scores(g)], [47, 1, [1, 0, 0]]);
  g = discard(flip(g), 0); // Bram legt 5 weg
  g = discard(flip(g), 1); // Cas legt 7 weg
  g = flip(g);
  assert.equal(keep(g), g); // 21 is lager dan 47
  assert.equal(take(g, 0), g); // je draaide al een kaart om
  assert.deepEqual([discardSpots(g), discard(g, 0) === g], [[2], true]); // eerst de lege plek
  g = discard(g, 2);
  assert.deepEqual(discardSpots(g), [0, 1, 2]);
  g = take(g, 1); // Bram pakt de 7
  assert.deepEqual([topOf(g.players[1]), g.piles, g.turn], [7, [[5], [], [21]], 2]);
  assert.equal(take(g, 1), g); // lege plek
});

test('omkeren: de speelrichting draait', () => {
  let g = keep(flip(make([11, 3])));
  assert.deepEqual([g.dir, g.turn], [-1, 2]);
  g = discard(flip(g), 0);
  assert.equal(g.turn, 1);
});

test('19 of 61: zelf kiezen, zolang het hoger is', () => {
  const g = flip(make([19]));
  assert.deepEqual([topOf(keep(g, 61).players[0]), topOf(keep(g, 19).players[0]), keep(g, 33) === g], [61, 19, true]);
  const p = { pile: [{ n: 47, v: 47 }] };
  assert.deepEqual([valuesFor(p, 19), valuesFor(p, 61), valuesFor({ pile: [{ n: 63, v: 63 }] }, 61)], [[61], [61], []]);
});

test('risico: ook de volgende kaart is voor jou, zelfs als die lager is', () => {
  let g = keep(flip(make([41, 3, 5])));
  assert.deepEqual([g.turn, g.forced, g.flipped], [0, true, null]);
  assert.equal(discard(g, 0), g);
  g = flip(g);
  assert.deepEqual([topOf(g.players[0]), scores(g), g.turn, g.forced], [3, [2, 0, 0], 1, false]);
  // risico na risico, en daarna een keuzekaart
  g = flip(flip(keep(flip(make([41, 51, 19])))));
  assert.deepEqual([g.choose, g.forced, g.turn], [true, true, 0]);
  g = keep(g, 19);
  assert.deepEqual([topOf(g.players[0]), scores(g)[0], g.turn], [19, 3, 1]);
});

test('99 is 3 punten', () => assert.equal(scores(keep(flip(make([99]))))[0], 3));

test('ronde klaar als de stapel op is; aflegstapels blijven, wie het minst heeft begint', () => {
  let g = make([1, 3, 5, 7]);
  for (let i = 0; i < 16; i++) g = i < 3 ? keep(flip(g)) : i === 3 ? keep(flip(g)) : discard(flip(g), discardSpots(g)[0]);
  assert.deepEqual([g.phase, g.round, g.players.map((p) => p.pile.length)], ['between', 1, [2, 1, 1]]);
  assert.equal(starter(g), 1); // Bram (3) en Cas (5) hebben er 1; Bram de laagste
  assert.equal(g.turn, 1);
  assert.equal(flip(g), g);
  const piles = g.piles;
  g = nextRisk(g);
  assert.deepEqual([g.round, g.phase, cardsLeft(g), g.piles, topOf(g.players[0]), scores(g)], [2, 'play', 16, piles, 0, [2, 1, 1]]);
});

test('hele spellen lopen altijd goed af en elke kaart is op één plek', () => {
  for (let k = 0; k < 300; k++) {
    let g = createRisk({ names: ['A', 'B', 'C', 'D', 'E'].slice(0, 2 + (k % 4)) });
    for (let n = 0; g.winner === null; n++) {
      assert.ok(n < 500);
      const p = g.players[g.turn];
      if (g.phase === 'between') g = nextRisk(g);
      else if (g.phase === 'guess') g = guess(g, guessers(g).find((i) => !(i in g.guesses)), k % 2 ? g.rest : []);
      else if (g.flipped !== null) {
        const v = g.forced ? [19] : valuesFor(p, g.flipped);
        g = v.length && Math.random() < 0.6 ? keep(g, v[0]) : g.forced ? keep(g, 61) : discard(g, discardSpots(g)[0]);
      } else {
        const i = g.forced ? -1 : g.piles.findIndex((x) => x.length && valuesFor(p, x.at(-1)).length);
        g = i >= 0 && Math.random() < 0.5 ? take(g, i, valuesFor(p, g.piles[i].at(-1))[0]) : flip(g);
      }
      if (g.winner === null) {
        const all = [...g.deck.order.slice(g.deck.pos), ...g.rest, ...g.piles.flat(), ...(g.flipped === null ? [] : [g.flipped]), ...g.players.flatMap((x) => [...x.pile, ...x.won].map((c) => c.n))];
        assert.equal(new Set(all).size, 50);
        assert.equal(all.length, 50);
      }
    }
    assert.equal(g.rest.length, 2);
    assert.equal(g.players[g.winner].score, Math.max(...scores(g)));
  }
});

test('raden: alleen wie de minste kaarten heeft, en bij gelijk wint de hoogste kaart', () => {
  const base = { ...make([]), phase: 'guess', rest: [7, 99] };
  const at = (...lists) => ({ ...base, players: lists.map((l, i) => ({ name: 'ABC'[i], score: l.length, pile: [], won: l.map((n) => ({ n, v: n })) })) });
  let g = at([1, 3, 5], [9], [11]);
  assert.deepEqual(guessers(g), [1, 2]);
  assert.equal(guess(g, 0, [7]), g);
  g = guess(g, 1, [7, 99, 5]);
  assert.equal(g.winner, null);
  assert.equal(guess(g, 1, [5]), g); // één keer
  g = guess(g, 2, [8, 7]);
  assert.deepEqual([scores(g), g.winner], [[3, 5, 2], 1]);
  g = guess(at([1, 95], [3, 97], [5]), 2, []);
  assert.equal(g.winner, 1);
  const again = againRisk(g);
  assert.deepEqual([scores(again), again.turn, again.winner], [[0, 0, 0], 2, null]);
});

test('meedoen tot 5 spelers, wachten op genoeg spelers en overslaan', () => {
  const g = make([47], ['Anna', '', '']);
  assert.equal(flip(g), g);
  const [h] = joinRisk(g, 'Bram', 2);
  assert.equal(keep(flip(h)).turn, 2); // vrije plek overslaan
  assert.throws(() => joinRisk(make([], ['A', 'B', 'C', 'D', 'E']), 'F'), /al 5 spelers/);
  assert.equal(skipRisk(h).turn, 2);
  assert.deepEqual(skipRisk(flip(h)).piles[0], [47]);
});
