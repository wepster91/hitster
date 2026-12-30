import test from 'node:test';
import assert from 'node:assert/strict';
import { LIB, againWho, answered, beginRace, createWho, endRace, guessing, hintsFor, idsOf, joinWho, judgeWho, nextRacer, nextWho, notYet, openAll, parseOwn, raceCard, seekers, skipWho, startWho, swapCard, takeHint, whoCard, whoOrder } from '../src/who.js';
import { WHO } from '../src/whocards.js';

const order = whoOrder(LIB.map(idsOf));
const make = (names = ['An', 'Bo', 'Cas'], more) => startWho(createWho({ names, order, ...more }), () => 0);
const win = (g) => judgeWho(guessing(g), true);

test('kaartjes: genoeg, geen dubbele, elk met omschrijving die de naam niet verklapt', () => {
  for (const cat of LIB) {
    assert.ok(WHO[cat].length >= 100, `${cat}: ${WHO[cat].length}`);
    assert.equal(new Set(WHO[cat].map(([n]) => n.toLowerCase())).size, WHO[cat].length);
    for (const c of WHO[cat]) {
      assert.ok(c.length === 2 && c[0] && c[1], c.join());
      for (const w of c[0].toLowerCase().split(/[\s-]+/)) if (w.length > 4 && !['koning', 'koningin', 'prinses'].includes(w)) assert.ok(!c[1].toLowerCase().includes(w), c.join());
    }
  }
});

test('stapel: alle soorten door elkaar, eigen kaartjes erbij, niets dubbel', () => {
  assert.equal(new Set(order).size, order.length);
  assert.equal(new Set(order.slice(0, 3).map((n) => Math.floor(n / 1000))).size, 3);
  const mixed = whoOrder([idsOf('nl')], 2);
  assert.equal(mixed.slice(0, 4).filter((n) => n >= 9000).length, 2);
  assert.deepEqual(parseOwn(' Oom  Jan\n\noom jan\nTante Riet'), ['Oom Jan', 'Tante Riet']);
});

test('beurt: ja is nog een vraag, nee is de volgende, fout geraden ook', () => {
  let g = make();
  assert.deepEqual([g.phase, g.turn, new Set(g.players.map((p) => p.card)).size], ['ask', 0, 3]);
  g = answered(answered(g, true), false);
  assert.deepEqual([g.turn, g.players[0].asked], [1, 2]);
  assert.equal(judgeWho(g, true), g);
  assert.equal(notYet(guessing(g)).turn, 1);
  g = judgeWho(guessing(g), false);
  assert.deepEqual([g.turn, g.last], [2, { player: 1, right: false }]);
  assert.equal(skipWho(g).turn, 0);
});

test('punten: 3, 2, 1, hints kosten er een, de laatste hoeft niet alleen verder', () => {
  let g = make(['An', 'Bo', 'Cas', 'Dé']);
  g = win(g);
  assert.deepEqual([g.players[0].score, g.turn, seekers(g)], [3, 1, [1, 2, 3]]);
  g = takeHint(takeHint(takeHint(g, 1), 1), 0);
  assert.deepEqual([g.players[1].hints, g.players[0].hints], [2, 0]);
  g = win(g);
  assert.equal(g.players[1].score, 1);
  g = answered(g, false);
  assert.equal(g.turn, 3);
  g = answered(g, false);
  assert.equal(g.turn, 2);
  g = win(g);
  assert.deepEqual([g.phase, g.revealed, g.players.map((p) => p.score)], ['result', true, [3, 1, 1, 0]]);
});

test('rondes: nieuwe kaartjes, winnaar na de laatste, extra ronde bij gelijke stand', () => {
  let g = openAll(make(['An', 'Bo'], { rounds: 1 }));
  assert.equal(nextWho(g).winner, null);
  g = nextWho(g);
  assert.deepEqual([g.round, g.turn, g.phase], [2, 1, 'ask']);
  g = nextWho(win(g));
  assert.equal(g.winner, 1);
  assert.deepEqual([againWho(g).phase, againWho(g).players[1].score, againWho(g).deck.pos], ['lobby', 0, 4]);
});

test('ander kaartje, later meedoen, vrije plekken en eigen kaartjes', () => {
  let g = createWho({ names: ['An', '', ''], order: [9000, 9001, 2000, 0, 1000], own: ['Oom Jan', 'De kat'] });
  assert.equal(startWho(g), g);
  g = startWho(joinWho(g, 'Bo', 2)[0], () => 0);
  assert.deepEqual([g.players[1].card, whoCard(g, g.players[0].card).name, answered(g, false).turn], [null, 'Oom Jan', 2]);
  assert.deepEqual(hintsFor(g, 9000), ['Het zijn 6 letters', 'Beginletters: O J']);
  assert.equal(hintsFor(g, 2000)[0], 'Voorwerpen: ding in huis');
  const s = swapCard(takeHint(g, 0), 0);
  assert.deepEqual([s.players[0].card, s.players[0].hints], [2000, 0]);
  const [j, i] = joinWho(s, 'Cas', 1);
  assert.deepEqual([i, j.players[1].card, j.turn], [1, 0, 0]);
  assert.equal(joinWho(j, 'Dé')[0].players[3].card, 1000);
});

test('tijdrace: goed is een punt, pas niet, iedereen één beurt en bij gelijk nog een', () => {
  let g = make(['An', 'Bo', 'Cas', ''], { race: 3 });
  assert.deepEqual([g.phase, g.turn, g.goal], ['ready', 0, null]);
  const turn = (n) => {
    g = beginRace(g, 1000);
    assert.deepEqual([g.startedAt, g.players.filter((p) => p.card !== null).length], [1000, 1]);
    for (let i = 0; i < n; i++) g = raceCard(g, true);
    g = raceCard(g, false);
    g = nextRacer(endRace(g));
  };
  turn(2);
  assert.deepEqual([g.turn, g.players[0].score, g.done, g.phase], [1, 2, [], 'ready']);
  assert.equal(raceCard(g, true), g);
  turn(4);
  turn(4);
  assert.deepEqual([g.winner, g.phase, g.turn], [null, 'ready', 1]);
  turn(1);
  assert.equal(g.turn, 2);
  g = nextRacer(g); // Cas slaat over
  assert.deepEqual([g.winner, g.players.map((p) => p.score)], [1, [2, 5, 4, 0]]);
  assert.deepEqual([againWho(g).race, startWho(againWho(g)).phase], [3, 'ready']);
});

test('tijdrace: wie tijdens het spel aansluit krijgt ook een beurt', () => {
  let g = beginRace(make(['An', 'Bo'], { race: 5 }), 1);
  g = joinWho(g, 'Cas')[0];
  assert.deepEqual([g.turn, g.players[2].card], [0, null]);
  g = nextRacer(endRace(beginRace(nextRacer(endRace(g)), 2)));
  assert.equal(g.turn, 2);
});
