import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'geluid-'));
const { app } = await import('../src/index.js');
const { addAnswer, createSharedGame } = await import('../src/games.js');

test('eigen geluiden: alleen na aanmelden toevoegen en verwijderen, afspelen kan iedereen', async (t) => {
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = (p, method = 'GET', body, cookie = '') => fetch(base + p, { method, headers: { 'Content-Type': 'application/json', cookie }, body: body && JSON.stringify(body) });
  const wav = Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVEfmt '), Buffer.alloc(3000)]);
  const sound = { answer: ' De  kliko ', hints: ['Elke week', ''], audio: wav.toString('base64') };
  assert.deepEqual([(await call('/sounds')).status, (await call('/sounds', 'POST', sound)).status, (await call('/sounds/x', 'DELETE')).status], [401, 401, 401]);
  await call('/admin/status');
  const { setupCode } = await import('../src/admin.js');
  const made = await call('/admin/setup', 'POST', { code: setupCode(), password: 'geheim-genoeg' });
  const cookie = made.headers.get('set-cookie').split(';')[0];
  assert.deepEqual((await (await call('/sounds', 'GET', null, cookie)).json()).sounds, []);
  for (const bad of [{ ...sound, answer: ' ' }, { ...sound, audio: Buffer.alloc(3000).toString('base64') }, { ...sound, audio: 5 }]) assert.equal((await call('/sounds', 'POST', bad, cookie)).status, 400);
  const [s] = (await (await call('/sounds', 'POST', sound, cookie)).json()).sounds;
  assert.deepEqual([s.answer, s.hints], ['De kliko', ['Elke week']]);
  const play = await fetch(`${base}/sounds/${s.id}.wav`);
  assert.deepEqual([play.status, play.headers.get('content-type'), (await play.arrayBuffer()).byteLength], [200, 'audio/wav', wav.length]);
  assert.equal((await fetch(`${base}/sounds/..%2Flijst.wav`)).status, 404);
  assert.deepEqual((await (await call(`/sounds/${s.id}`, 'DELETE', null, cookie)).json()).sounds, []);
  assert.equal((await fetch(`${base}/sounds/${s.id}.wav`)).status, 404);

  // Eigen antwoorden bij de thuiseditie: alleen in een spel dat de beheerder start.
  assert.deepEqual([(await call('/box')).status, (await call('/box', 'PUT', { cards: {} })).status], [401, 401]);
  await call('/box', 'PUT', { cards: { 12: { answer: ' De  kliko', hints: ['Elke week'] }, 201: { answer: 'x' }, 3: {} } }, cookie);
  assert.deepEqual((await (await call('/box', 'GET', null, cookie)).json()).cards, { 12: { answer: 'De kliko', hints: ['Elke week'] } });
  const state = { sku: 'sound', mode: 'sound', box: true, phase: 'ask', answer: '', players: [{ name: 'A' }], deck: { order: [12, 5], pos: 0 }, winner: null };
  const start = async (c) => (await (await call('/games', 'POST', { state }, c)).json());
  const [mine, strange] = [await start(cookie), await start('')];
  assert.equal('trusted' in mine, false);
  const card = async (g) => (await call(`/games/${g.code}/box`)).json();
  assert.deepEqual([(await card(mine)).answer, await card(strange)], ['De kliko', {}]);
  for (const g of [strange, mine]) {
    const put = (rev, more) => call(`/games/${g.code}`, 'PUT', { rev, state: { ...state, deck: { order: [12, 5], pos: 1 }, ...more } });
    await put(1, { answer: g === mine ? 'Een rits' : 'Onzin' });
    await put(2, { answer: g === mine ? 'Een rits' : 'Onzin', phase: 'result' });
  }
  assert.deepEqual((await (await call('/box', 'GET', null, cookie)).json()).cards[5], { hints: [], answer: 'Een rits' });
  assert.equal((await card(mine)).answer, 'Een rits');
});

test('Wat hoor je?: antwoorden kan pas na het geluid en niet als spelleider', () => {
  const make = (more) => createSharedGame({ sku: 'sound', mode: 'sound', phase: 'ask', plays: 1, turn: 0, winner: null, players: [{ name: 'A' }, { name: 'B' }], deck: { order: [1], pos: 0 }, ...more }).code;
  const a = { round: 'r', value: 'een koe' };
  assert.deepEqual([addAnswer(make(), { ...a, player: 1 }), addAnswer(make(), { ...a, player: 0 }), addAnswer(make({ plays: 0 }), { ...a, player: 1 }), addAnswer(make({ phase: 'check' }), { ...a, player: 1 })], [200, 409, 409, 409]);
});
