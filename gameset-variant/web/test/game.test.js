import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buyCard, canBet, dropNext, flip, placeBet, removeBet, reopen, withNext, ERAS, MIC_COLORS, contenders, dealEras, splitEras, activePlayer, catchMic, judgeTask, placeMicCard, throwMic, attempt, createGame, dealStart, finishTurn, fits, insertCard, openSlots, receiver, scoreOf, skipCard, upgrade } from '../src/game.js';

const nrs = ['1', '2', '3', '4', '5', '6'];
const deck = { order: nrs, pos: 0 };
const c = (n, year) => ({ n, year });

test('plek op de tijdlijn, ook met gelijke jaren', () => {
  const t = [c('a', 1970), c('b', 1985), c('c', 1985), c('d', 2000)];
  assert.equal(fits(t, 0, 1960), true);
  assert.equal(fits(t, 0, 1971), false);
  assert.equal(fits(t, 1, 1985), true);
  assert.equal(fits(t, 2, 1985), true);
  assert.equal(fits(t, 3, 1985), true);
  assert.equal(fits(t, 4, 1985), false);
  assert.equal(fits(t, 4, 2000), true);
  assert.deepEqual(insertCard(t, c('x', 1990), 0).map((x) => x.year), [1970, 1985, 1985, 1990, 2000]);
});

test('tijdlijn: uitdelen, goed, fout, winnen en ongedaan maken', () => {
  let g = createGame({ sku: 'aaaa0001', mode: 'timeline', goal: 2, names: ['Ann', ' '], deck });
  assert.equal(g.players[1].name, 'Speler 2');
  g = dealStart(g, [c('1', 1980), c('2', 1990)], { ...deck, pos: 2 });
  // Ann fout -> Speler 2 mag, kaart blijft dicht
  g = attempt({ ...g, slot: 0 }, 1995);
  assert.deepEqual([g.revealed, activePlayer(g), g.slot, receiver(g)], [false, 1, null, null]);
  // Speler 2 goed -> open, kaart naar Speler 2, die wint
  g = attempt({ ...g, slot: 1 }, 1995);
  assert.deepEqual([g.revealed, receiver(g)], [true, 1]);
  const before = g;
  g = finishTurn(g, c('3', 1995), receiver(g), nrs);
  assert.equal(g.winner, 1);
  assert.deepEqual([g.turn, g.deck.pos, g.tries, g.solver, g.revealed], [1, 3, [], null, false]);
  assert.deepEqual(g.players.map((p) => p.timeline.map((x) => x.year)), [[1980], [1990, 1995]]);
  assert.deepEqual(g.undo, { ...before, undo: null });
});

test('tijdlijn: pas open als iedereen fout zat, en uitslag aanpassen', () => {
  let g = createGame({ sku: 'aaaa0001', mode: 'timeline', goal: null, names: ['A', 'B', 'C'], deck });
  g = { ...dealStart(g, [c('1', 1980), c('2', 1981), c('3', 1982)], { ...deck, pos: 3 }), turn: 2 };
  const order = [];
  while (!g.revealed) {
    order.push(activePlayer(g));
    g = attempt({ ...g, slot: 0 }, 2000);
  }
  assert.deepEqual(order, [2, 0, 1]);
  assert.equal(receiver(g), null);
  const none = finishTurn(g, c('4', 2000), receiver(g), nrs);
  assert.deepEqual(none.players.map((p) => p.timeline.length), [1, 1, 1]);
  assert.equal(none.turn, 0);
  const given = finishTurn({ ...g, override: 0 }, c('4', 2000), 0, nrs);
  assert.deepEqual(given.players[0].timeline.map((x) => x.year), [1980, 2000]);
  assert.equal(receiver({ ...g, solver: 1, override: 'none' }), null);
});

test('één speler: fout is meteen open; oud bewaard spel wordt bijgewerkt', () => {
  let g = dealStart(createGame({ sku: 'aaaa0001', mode: 'timeline', goal: null, names: ['A'], deck }), [c('1', 1980)], { ...deck, pos: 1 });
  assert.equal(attempt({ ...g, slot: 0 }, 2000).revealed, true);
  const { tries, solver, ...old } = { ...g, slot: 1, revealed: true, override: true };
  assert.deepEqual([upgrade(old).tries, upgrade(old).revealed, upgrade(old).override], [[], false, null]);
});

test('raden: punten, overslaan en opnieuw schudden', () => {
  let g = createGame({ sku: 'aaaa0001', mode: 'guess', goal: null, names: ['A', 'B', 'C'], deck: { order: nrs, pos: 4 } });
  g = finishTurn(g, c('5'), 0, nrs);
  assert.deepEqual(g.players.map((p) => p.score), [1, 0, 0]);
  g = skipCard(g, nrs);
  assert.equal(g.turn, 1);
  assert.equal(g.deck.pos, 0);
  assert.deepEqual([...g.deck.order].sort(), nrs);
  assert.equal(g.winner, null);
});

test('na schudden komen kaarten op tafel niet terug', () => {
  let g = createGame({ sku: 'aaaa0001', mode: 'timeline', goal: null, names: ['A'], deck });
  g = dealStart(g, [c('1', 1980)], { ...deck, pos: 5 });
  g = finishTurn({ ...g, slot: 1 }, c('6', 1999), 0, nrs);
  assert.deepEqual([...g.deck.order].sort(), ['2', '3', '4', '5']);
});

test('Flying Mic: vangen, opdracht fout, ander team, leggen', () => {
  let g = createGame({ sku: 'aaaa0078', mode: 'mic', goal: 2, names: ['', 'Rood'], deck, micType: 'real' });
  assert.deepEqual(g.players.map((p) => p.name), ['Team 1', 'Rood']);
  assert.equal(g.dealt, false);
  g = dealStart(g, [c('1', 1980), c('2', 1990)], { ...deck, pos: 2 });
  g = catchMic(g, 1, 'green');
  assert.equal(activePlayer(g), 1);
  g = judgeTask(g, false);
  assert.deepEqual([activePlayer(g), g.revealed, g.mic.color], [0, false, 'green']);
  g = judgeTask(g, true);
  assert.equal(g.placing, true);
  const placed = placeMicCard({ ...g, slot: 1 }, 1999);
  assert.deepEqual([placed.revealed, receiver(placed)], [true, 0]);
  const done = finishTurn(placed, c('3', 1999), 0, nrs);
  assert.deepEqual([done.winner, done.mic, done.placing, done.tries.length, scoreOf(done, done.players[0])], [0, null, false, 0, 2]);
  const wrong = placeMicCard({ ...g, slot: 0 }, 1999);
  assert.deepEqual([wrong.revealed, receiver(wrong), wrong.misplaced], [true, null, { player: 0, slot: 0 }]);
});

test('Flying Mic: alle teams fout, en eerlijk werpen', () => {
  let g = createGame({ sku: 'aaaa0078', mode: 'mic', goal: 8, names: ['A', 'B', 'C'], deck });
  g = catchMic(g, 2, 'pink');
  g = judgeTask(judgeTask(judgeTask(g, false), false), false);
  assert.deepEqual([g.revealed, receiver(g), g.tries.map((t) => t.player)], [true, null, [2, 0, 1]]);
  const seen = {};
  for (let i = 0; i < 6000; i++) {
    const m = throwMic(g);
    seen[m.team] = (seen[m.team] || 0) + 1;
    seen[m.color] = (seen[m.color] || 0) + 1;
  }
  for (const k of [0, 1, 2]) assert.ok(Math.abs(seen[k] - 2000) < 250);
  for (const k of Object.keys(MIC_COLORS)) assert.ok(Math.abs(seen[k] - 1500) < 250);
});

test('Battle of the Generations: grenzen van de tijdperken', () => {
  const s = splitEras([c('a', 1984), c('b', 1985), c('c', 2005), c('d', 2006), c('e', null), c('f', 1903)]);
  assert.deepEqual(s, { vinyl: ['a', 'f'], cd: ['b', 'c'], streaming: ['d'] });
  assert.equal(Object.keys(ERAS).length, 3);
});

test('Battle of the Generations: eigen stapel per team', () => {
  const decks = { vinyl: { order: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'], pos: 0 }, cd: { order: [], pos: 0 }, streaming: { order: ['s1', 's2', 's3', 's4'], pos: 0 } };
  const year = { v1: 1960, v2: 1970, v3: 1975, v4: 1965, s1: 2010, s2: 2015 };
  let g = createGame({ sku: 'x', mode: 'generations', goal: 3, names: ['Oud', 'Jong', 'Ook oud'], eras: ['vinyl', 'streaming', 'vinyl'], decks });
  g = dealEras(g, (n) => c(n, year[n]));
  assert.deepEqual(g.players.map((p) => p.timeline[0].n), ['v1', 's1', 'v2']);
  const now = () => g.deck.order[g.deck.pos];
  assert.equal(now(), 'v3');
  // fout: alleen het andere team met hetzelfde tijdperk mag het proberen
  assert.deepEqual(contenders(g), [0, 2]);
  g = attempt({ ...g, slot: 0 }, 1975);
  assert.deepEqual([activePlayer(g), g.revealed], [2, false]);
  g = attempt({ ...g, slot: 1 }, 1975);
  assert.equal(receiver(g), 2);
  g = finishTurn(g, c('v3', 1975), 2, nrs);
  assert.deepEqual([g.turn, now()], [1, 's2']);
  // enige team met dit tijdperk: fout is meteen open
  assert.equal(attempt({ ...g, slot: 0 }, 2015).revealed, true);
  g = skipCard(g, nrs);
  assert.deepEqual([g.turn, now()], [1, 's3']);
  g = finishTurn({ ...g, slot: 1 }, c('s3', 2020), 1, nrs);
  assert.deepEqual([g.turn, now()], [2, 'v4']);
  g = finishTurn(g, c('v4', 1965), 2, nrs);
  assert.equal(g.winner, 2);
  assert.deepEqual([g.undo.turn, g.undo.deck.pos], [2, 3]);
  // stapel op: opnieuw schudden binnen het tijdperk, zonder kaarten die op tafel liggen
  g = { ...g, winner: null, turn: 0, deck: { ...g.decks.vinyl, pos: 5 } };
  g = skipCard(g, nrs);
  assert.deepEqual([...g.deck.order].sort(), ['v5', 'v6']);
});

const classic = (years = [1980, 1990, 2000], goal = 10) =>
  dealStart(createGame({ sku: 'aaaa0001', mode: 'timeline', goal, names: ['A', 'B', 'C'].slice(0, years.length), deck: { order: ['1', '2', '3', '4', '5', '6', '7', '8'], pos: 0 } }), years.map((y, i) => c(`s${i}`, y)), { order: ['1', '2', '3', '4', '5', '6'], pos: 0 });
const tokens = (g) => g.players.map((p) => p.tokens);

test('Classic: HITSTER roepen en stelen', () => {
  let g = { ...classic(), slot: 0, betting: true };
  assert.deepEqual([tokens(g), canBet(g)], [[2, 2, 2], [1, 2]]);
  assert.equal(placeBet(g, 1, 0), g, 'niet op de plek van de speler zelf');
  assert.equal(placeBet(g, 0, 1), g, 'niet op je eigen kaart');
  g = placeBet(g, 1, 1);
  assert.equal(placeBet(g, 2, 1), g, 'elke plek maar één token');
  assert.deepEqual([tokens(g), canBet(g)], [[2, 1, 2], [2]]);
  assert.deepEqual(tokens(removeBet(g, 1)), [2, 2, 2]);
  assert.deepEqual([tokens(reopen(g)), reopen(g).bets, reopen(g).betting], [[2, 2, 2], [], false]);

  const stolen = flip(g, 1985); // A legde vóór 1980, B zei erna
  assert.deepEqual([receiver(stolen), stolen.misplaced], [1, { player: 0, slot: 0 }]);
  const next = finishTurn({ ...stolen, named: true }, c('1', 1985), 1, nrs);
  assert.deepEqual(next.players.map((p) => p.timeline.map((x) => x.year)), [[1980], [1985, 1990], [2000]]);
  assert.deepEqual([tokens(next), next.turn, next.bets, next.named, next.slot], [[3, 1, 2], 1, [], false, null]);

  const own = flip(g, 1970); // A had gelijk: B is zijn token kwijt
  assert.deepEqual([receiver(own), tokens(finishTurn(own, c('1', 1970), 0, nrs))], [0, [2, 1, 2]]);
  const same = flip(g, 1980); // gelijk jaar: beide plekken goed, de speler houdt de kaart
  assert.equal(receiver(same), 0);
  assert.equal(receiver(flip({ ...g, bets: [] }, 1985)), null);
});

test('Classic: overslaan, hooguit 5 tokens, kaart kopen en beurt overslaan', () => {
  let g = classic();
  assert.deepEqual(tokens(skipCard(g, nrs, true)), [1, 2, 2]);
  assert.deepEqual(tokens(skipCard(g, nrs)), [2, 2, 2]);
  const rich = { ...g, players: g.players.map((p, i) => ({ ...p, tokens: i === 1 ? 4 : 5 })) };
  assert.deepEqual(tokens(finishTurn({ ...rich, named: true }, c('1', 1970), null, nrs)), [5, 4, 5]);
  assert.equal(buyCard(g, 1, c('2', 1995), g.deck), g, 'te weinig tokens');

  const deck = dropNext(withNext(rich, nrs));
  assert.deepEqual([deck.order, deck.pos], [['1', '3', '4', '5', '6'], 0]);
  g = buyCard({ ...rich, slot: 1 }, 1, c('2', 1985), deck);
  assert.deepEqual([tokens(g), g.slot, g.turn, g.players[1].timeline.map((x) => x.year)], [[5, 1, 5], 1, 0, [1985, 1990]]);
  g = finishTurn(g, c('1', 1970), null, nrs);
  assert.deepEqual([g.turn, g.players[1].skips], [2, undefined], 'B slaat één beurt over');
  g = finishTurn(finishTurn(g, c('3', 1970), null, nrs), c('4', 1970), null, nrs);
  assert.equal(g.turn, 1);

  const all = { ...rich, players: rich.players.map((p) => ({ ...p, skips: true })) };
  assert.equal(finishTurn(all, c('1', 1970), null, nrs).turn, 1);
  assert.equal(buyCard({ ...rich, goal: 2 }, 2, c('2', 1985), deck).winner, 2);
  const solo = classic([1980]);
  assert.equal(buyCard({ ...solo, players: [{ ...solo.players[0], tokens: 3 }] }, 0, c('2', 1985), deck).players[0].skips, undefined);
  const last = withNext({ ...rich, deck: { order: ['1', '2', '3'], pos: 2 } }, ['1', '2', '3', '4']);
  assert.deepEqual([last.pos, last.order[0], last.order.length], [0, '3', 4]);
});

test('Classic: oud Tijdlijn-spel krijgt tokens', () => {
  const g = classic();
  const old = { ...g, tries: [{ player: 0, slot: 0 }], players: g.players.map(({ tokens: t, ...p }) => p) };
  delete old.bets;
  const now = upgrade(old);
  assert.deepEqual([tokens(now), now.bets, now.tries, now.players[0].timeline.length], [[2, 2, 2], [], [], 1]);
});

test('geen keuzeplek tussen kaarten uit hetzelfde jaar, en dat kost niemand een goed antwoord', () => {
  const t = [c('a', 1970), c('b', 1985), c('c', 1985), c('d', 1985), c('e', 2000)];
  assert.deepEqual(openSlots(t), [0, 1, 4, 5]);
  assert.deepEqual(openSlots([c('a', 1970)]), [0, 1]);
  for (let y = 1960; y < 2010; y++) assert.ok(openSlots(t).some((i) => fits(t, i, y)));
});
