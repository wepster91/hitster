import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, LINES, answering, joinBingo, skipSpinner, answerText, answersOf, bestCell, checkAnswer, reveal, roundOf, validAnswer, chooseErase, dealCards, lineOf, scoreRound, startClock, toggleExact, toggleRight } from '../src/bingo.js';
import { againBingo, createGame, finishBingo, scoreOf, skipCard } from '../src/game.js';

const nrs = ['1', '2', '3', '4'];
const make = (names = ['A', 'B', 'C']) => createGame({ sku: 'aaaa0001', mode: 'bingo', goal: 1, names, deck: { order: nrs, pos: 0 }, level: 'easy' });
const cross = (g, i, crosses) => ({ ...g, players: g.players.map((p, j) => (j === i ? { ...p, crosses } : p)) });
const row = [0, 1, 2, 3];

test('kaarten: elke lijn heeft alle vijf kleuren en iedereen krijgt een andere', () => {
  const cards = dealCards(10, Object.keys(LEVELS.expert.cats));
  assert.equal(LINES.length, 12);
  for (const c of cards) for (const l of LINES) assert.equal(new Set(l.map((i) => c[i])).size, 5);
  assert.equal(new Set(cards.map(String)).size, 10);
});

test('kruisje, volle lijn wint, ongedaan maken', () => {
  let g = cross(make(), 0, row);
  g = { ...g, cat: g.players[0].card[4], revealed: true };
  assert.equal(bestCell(g.players[0], g.cat), 4);
  const marked = toggleRight(g, 0);
  assert.deepEqual(toggleRight(marked, 0).right, {});
  const done = finishBingo(marked, nrs);
  assert.deepEqual([done.winner, done.duel, done.cat, done.revealed, done.turn, done.deck.pos], [0, null, null, false, 1, 1]);
  assert.equal(scoreOf(done, done.players[0]), 5);
  assert.deepEqual(done.undo, { ...marked, undo: null });
  assert.equal(finishBingo({ ...marked, goal: null }, nrs).winner, null);
});

test('gelijk: beslissingsronde tot er één goed is', () => {
  let g = make();
  g = cross(cross(g, 0, [0, 1, 2, 3, 4]), 2, [0, 1, 2, 3, 4]);
  g = finishBingo(g, nrs);
  assert.deepEqual([g.winner, g.duel], [null, [0, 2]]);
  assert.deepEqual(scoreRound({ ...g, right: {} }).duel, [0, 2]);
  assert.deepEqual(scoreRound({ ...g, right: { 0: 5, 2: 5 } }).duel, [0, 2]);
  assert.equal(finishBingo({ ...g, right: { 2: null } }, nrs).winner, 2);
});

test('precies goed: kruisje van een ander wissen voorkomt zijn lijn', () => {
  let g = cross(make(), 1, row);
  g = { ...g, cat: g.players[1].card[4], revealed: true };
  g = chooseErase(toggleExact(toggleRight(toggleRight(g, 0), 1), 0), 0, 1, 2);
  const r = scoreRound(g);
  assert.equal(r.winner, null);
  assert.deepEqual([...r.players[1].crosses].sort(), [0, 1, 3, 4]);
  assert.deepEqual(chooseErase(g, 0, 1, 2).erase, {});
  assert.deepEqual(toggleRight(g, 0).erase, {});
});

test('geen vrij vakje, andere kaart houdt de kleur, antwoorden', () => {
  let g = make();
  const cat = 'decade';
  const all = g.players[0].card.flatMap((c, i) => (c === cat ? [i] : []));
  assert.equal(lineOf(all), null);
  g = toggleRight({ ...cross(g, 0, all), cat, revealed: true }, 0);
  assert.equal(g.right[0], null);
  assert.equal(scoreRound(g).players[0].crosses.length, 5);
  assert.equal(skipCard(g, nrs).cat, cat);
  const c = LEVELS.easy.cats;
  assert.equal(answerText('solo', c.solo, { artistType: 'solo' }), 'Soloartiest');
  assert.equal(answerText('solo', c.solo, { artistType: 'group' }), 'Groep');
  assert.equal(answerText('solo', c.solo, { artists: ['A', 'B'] }), 'Groep');
  assert.equal(answerText('solo', c.solo, { artists: ['A'] }), 'Onbekend: beslis samen');
  assert.equal(answerText('decade', c.decade, {}, 1989), '1980 t/m 1989');
  assert.equal(answerText('y2000', c.y2000, {}, 2000), 'Nee, 2000 of later');
  assert.equal(answerText('year2', c.year2, {}, 1999), '1997 t/m 2001');
  assert.equal(answerText('exact', LEVELS.expert.cats.exact, {}, 1999), '1999');
});

test('ingevulde antwoorden: nakijken, bonus, oude ronde telt niet', () => {
  const easy = LEVELS.easy.cats;
  const song = { name: 'Hello (Radio Edit)', artist: 'The Beatles', artists: ['The Beatles'], artistType: 'group' };
  const ok = (key, cat, v, year) => checkAnswer(key, cat, v, song, year);
  assert.deepEqual(ok('year4', easy.year4, '1984', 1988), { right: true, exact: false });
  assert.deepEqual(ok('year4', easy.year4, '1983', 1988), { right: false, exact: false });
  assert.equal(ok('decade', easy.decade, '1980', 1989).right, true);
  assert.equal(ok('y2000', easy.y2000, 'no', 2000).right, true);
  assert.equal(ok('solo', easy.solo, 'solo', 2000).right, false);
  assert.equal(checkAnswer('solo', easy.solo, 'solo', { artists: ['X'] }, 2000), null);
  assert.equal(ok('title', LEVELS.expert.cats.title, 'hello!', 2000).right, true);
  assert.equal(ok('title', LEVELS.expert.cats.title, 'helo', 2000), null, 'bijna goed: spelers beslissen');
  assert.equal(ok('artist', LEVELS.expert.cats.artist, 'beatles', 2000).right, true);
  assert.equal(validAnswer('year4', easy.year4, '198'), false);

  let g = { ...make(), cat: 'year4', typed: { 0: '1988' } };
  const sent = { 1: { round: roundOf(g), value: '1950' }, 2: { round: 'oud', value: '1988' } };
  const answers = answersOf(g, sent);
  assert.deepEqual(answers, { 0: '1988', 1: '1950' });
  g = reveal(g, answers, song, 1988);
  assert.deepEqual([g.revealed, Object.keys(g.right), g.exact], [true, ['0'], [0]]);
  assert.deepEqual(finishBingo(g, nrs).typed, {});
});

test('klok: start één keer, en alleen bij een open vraag', () => {
  const g = { mode: 'bingo', winner: null, cat: 'x', revealed: false, startedAt: null };
  const on = startClock(g);
  assert.ok(on.startedAt > 0);
  assert.equal(startClock(on), on);
  for (const no of [{ cat: null }, { revealed: true }, { winner: 0 }]) assert.equal(startClock({ ...g, ...no }).startedAt, null);
});

test('zonder gedeeld toestel: vrije plekken doen niet mee, nieuwe speler krijgt een eigen kaart', () => {
  let g = createGame({ sku: 'aaaa0001', mode: 'bingo', goal: 1, names: ['', '', ''], deck: { order: nrs, pos: 0 }, level: 'easy', lead: true });
  assert.deepEqual(answering(g), []);
  [g] = joinBingo(g, 'Bram', 1);
  assert.deepEqual([g.turn, answering(g)], [1, [1]]);
  let seat;
  [g, seat] = joinBingo(g, 'Anna');
  assert.deepEqual([seat, answering(g), g.players[3].card.length, new Set(g.players.map((p) => p.card.join())).size], [3, [1, 3], 25, 4]);
  assert.throws(() => joinBingo(g, 'Speler 9'), /eigen naam/);
  const over = skipSpinner({ ...g, cat: 'solo', startedAt: 5 });
  assert.deepEqual([over.turn, over.cat, over.startedAt], [3, null, null]);
  g = finishBingo({ ...g, cat: 'solo', revealed: true }, nrs);
  assert.equal(g.turn, 3);
  assert.equal(finishBingo({ ...g, cat: 'solo', revealed: true }, nrs).turn, 1);
  assert.equal(againBingo(g), g);
  const n = againBingo({ ...g, winner: 1, code: 'BBBB' });
  assert.deepEqual([n.code, n.lead, n.winner, n.players.map((p) => p.name), n.players.every((p) => !p.crosses.length)], ['BBBB', true, null, ['Speler 1', 'Bram', 'Speler 3', 'Anna'], true]);
});
