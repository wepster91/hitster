import test from 'node:test';
import assert from 'node:assert/strict';
import { againQuiz, buzzedBy, createQuiz, enoughPlayers, giveUp, guessesOf, joinQuiz, judgeBuzz, nearPoints, nextQuiz, openBuzz, otherQuizSong, quizPlayers, quizRound, revealNear, skipLeader, undoQuiz } from '../src/quiz.js';

const make = (mode, names = ['Anna', 'Bram', 'Cas'], goal = 3) => createQuiz({ sku: 'aaaa0078', mode, goal, names, deck: { order: [1, 2, 3, 4], pos: 0 } });
const say = (g, values) => Object.fromEntries(Object.entries(values).map(([i, v]) => [i, { round: quizRound(g), value: String(v) }]));
const scores = (g) => g.players.map((p) => p.score);

test('dichtste bij: even ver ernaast krijgt allebei een punt, precies goed twee', () => {
  assert.deepEqual(nearPoints({ 0: 1978, 1: 1982, 2: 1990 }, 1980), { 0: 1, 1: 1 });
  assert.deepEqual(nearPoints({ 0: 1980, 1: 1980, 2: 1981 }, 1980), { 0: 2, 1: 2 });
  assert.deepEqual(nearPoints({}, 1980), {});
});

test('dichtste bij: oude antwoorden en vrije plekken tellen niet', () => {
  const g = make('near', ['Anna', 'Bram', '']);
  const sent = { ...say(g, { 0: 1980, 2: 1980 }), 1: { round: 'oud', value: '1980' } };
  assert.deepEqual(guessesOf(g, sent), { 0: 1980 });
  assert.equal(revealNear(g, sent, null), g);
  assert.deepEqual(guessesOf(otherQuizSong(g), sent), {});
});

test('dichtste bij: tegelijk over de streep, dan wint de hoogste of volgt een beslissingsronde', () => {
  let g = make('near', undefined, 2);
  let won = nextQuiz(revealNear({ ...g, players: g.players.map((p, i) => ({ ...p, score: i === 0 ? 1 : 0 })) }, say(g, { 0: 1980, 1: 1980 }), 1980));
  assert.equal(won.winner, 0);
  g = nextQuiz(revealNear(g, say(g, { 0: 1980, 1: 1980, 2: 1999 }), 1980));
  assert.deepEqual([g.winner, g.duel, g.turn], [null, [0, 1], 1]);
  assert.deepEqual(quizPlayers(g), [0, 1]);
  g = nextQuiz(revealNear(g, {}, 1990)); // niemand antwoordt
  assert.deepEqual(g.duel, [0, 1]);
  g = nextQuiz(revealNear(g, say(g, { 0: 1989, 1: 1991 }), 1990)); // weer gelijk
  assert.deepEqual([g.winner, g.duel], [null, [0, 1]]);
  g = revealNear(g, say(g, { 0: 1980, 1: 1991, 2: 1990 }), 1990);
  assert.deepEqual(scores(g), [2, 2, 0]);
  assert.equal(nextQuiz(g).winner, 1);
});

test('snelste vinger: knoppen pas open met muziek en genoeg spelers', () => {
  const two = make('buzz', ['Anna', 'Bram', '']);
  assert.equal(enoughPlayers(two), false);
  assert.equal(openBuzz(two), two);
  const g = make('buzz');
  assert.equal(buzzedBy(g, say(g, { 1: 'x' })), null);
  const open = openBuzz(g);
  assert.equal(buzzedBy(open, say(open, { 1: 'x' })), 1);
  assert.equal(buzzedBy(open, say(open, { 0: 'x' })), null); // de quizmaster zelf niet
});

test('snelste vinger: fout kost een punt, nooit onder nul, en de rest mag verder', () => {
  let g = openBuzz(make('buzz', ['Anna', 'Bram', 'Cas', 'Dora']));
  g = { ...g, players: g.players.map((p) => ({ ...p, score: p.name === 'Bram' ? 2 : 0 })) };
  const first = say(g, { 1: 'x' });
  g = judgeBuzz(g, 1, 0);
  assert.deepEqual([scores(g), g.phase, buzzedBy(g, first)], [[0, 1, 0, 0], 'ask', null]);
  assert.equal(judgeBuzz(g, 1, 2), g); // doet niet meer mee
  assert.equal(buzzedBy(undoQuiz(g), first), 1);
  g = judgeBuzz(g, 2, 0);
  assert.equal(g.players[2].score, 0);
  const good = judgeBuzz(g, 3, 2);
  assert.deepEqual([good.phase, good.solver, good.players[3].score], ['result', 3, 2]);
  assert.equal(judgeBuzz(g, 3, 0).phase, 'result'); // iedereen fout
});

test('snelste vinger: winnen, opgeven, overnemen en opnieuw', () => {
  let g = openBuzz(make('buzz', undefined, 2));
  assert.equal(nextQuiz(g), g);
  const end = nextQuiz(judgeBuzz(g, 2, 2));
  assert.equal(end.winner, 2);
  assert.deepEqual([scores(againQuiz(end)), againQuiz(end).winner], [[0, 0, 0], null]);
  assert.deepEqual([nextQuiz(giveUp(g)).turn, nextQuiz(giveUp(g)).open], [1, false]);
  assert.deepEqual([skipLeader(g).turn, skipLeader(g).phase], [1, 'ask']);
});

test('later aansluiten kan', () => {
  const [g, i] = joinQuiz(make('buzz'), 'Dora');
  assert.deepEqual([i, g.players[3]], [3, { name: 'Dora', score: 0 }]);
});
