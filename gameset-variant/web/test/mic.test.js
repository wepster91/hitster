import test from 'node:test';
import assert from 'node:assert/strict';
import { catchMic, createGame, judgeTask } from '../src/game.js';
import { micAnswer, micCheck, micOpen, micRound, micVotes } from '../src/mic.js';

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
