import test from 'node:test';
import assert from 'node:assert/strict';
import { catchMic, createGame, dealStart, judgeTask } from '../src/game.js';
import { micAnswer, micCheck, micOpen, micRound, micVotes, placeFromPhone } from '../src/mic.js';

const start = () => createGame({ sku: 'aaaa0078', mode: 'mic', goal: 8, names: ['A', 'B', 'C'], deck: { order: [1, 2, 3], pos: 0 }, micType: 'real' });
const song = { name: 'Vogue - Remastered', artist: 'Madonna', artists: ['Madonna'], artistType: 'solo' };

test('antwoord telt alleen van het team met de microfoon en alleen in deze beurt', () => {
  let g = start();
  assert.equal(micOpen(g), false);
  g = catchMic(g, 1, 'pink');
  const round = micRound(g);
  const sent = { 0: { round, value: 'stiekem' }, 1: { round, value: 'vogue' } };
  assert.equal(micAnswer(g, sent), 'vogue');
  assert.equal(micCheck(g, 'vogue', song), true);
  assert.equal(micCheck(g, 'vouge', song), null);
  const next = judgeTask(g, false);
  assert.notEqual(micRound(next), round);
  assert.equal(micAnswer(next, sent), null);
  assert.equal(micOpen(judgeTask(g, true)), false);
});

test('solo of groep en artiest worden nagekeken', () => {
  assert.equal(micCheck(catchMic(start(), 0, 'green'), 'solo', song), true);
  assert.equal(micCheck(catchMic(start(), 0, 'green'), 'group', song), false);
  assert.equal(micCheck(catchMic(start(), 0, 'blue'), 'madonna', song), true);
});

test('bij zingen stemmen alleen de andere teams', () => {
  const g = catchMic(start(), 0, 'yellow');
  const round = micRound(g);
  const sent = { 0: { round, value: 'yes' }, 1: { round, value: 'yes' }, 2: { round, value: 'no' } };
  assert.deepEqual(micVotes(g, sent), { yes: [1], no: [2] });
  assert.deepEqual(micVotes(g, { 1: { round: 'oud', value: 'yes' } }), { yes: [], no: [] });
  assert.equal(micAnswer(g, sent), null);
});

test('kaart leggen vanaf de telefoon kan één keer en alleen in de eigen beurt', () => {
  const cards = [1970, 1980, 1990].map((year, i) => ({ n: 10 + i, year, artist: 'x', name: 'y' }));
  const deck = { order: [1, 2, 3], pos: 0 };
  const open = catchMic(dealStart(start(), cards, deck), 1, 'pink');
  const round = micRound(open);
  assert.equal(placeFromPhone(open, round, 1, 1985), open); // antwoord nog niet goedgekeurd
  const g = judgeTask(open, true);
  assert.equal(placeFromPhone(g, 'oud', 1, 1985), g);
  assert.equal(placeFromPhone(g, round, 1, 1985).solver, 1);
  const wrong = placeFromPhone(g, round, 0, 1985);
  assert.deepEqual([wrong.solver, wrong.misplaced], [null, { player: 1, slot: 0 }]);
  assert.equal(placeFromPhone(wrong, round, 1, 1985), wrong); // geen tweede kans
});
