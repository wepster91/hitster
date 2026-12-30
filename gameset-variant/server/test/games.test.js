import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'hitster-games-'));
const state = (turn) => ({ sku: 'aaaa0001', mode: 'timeline', players: [{ name: 'A' }], deck: { order: ['1'], pos: 0 }, turn });

test('spel delen: maken, bijwerken, conflict en live meekijken', async () => {
  const { app } = await import('../src/index.js');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  const call = (method, p, body) =>
    new Promise((resolve, reject) => {
      const req = http.request({ port, host: '127.0.0.1', path: p, method, headers: { 'content-type': 'application/json' } }, (res) => {
        let t = '';
        res.on('data', (c) => (t += c));
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(t) }));
      });
      req.on('error', reject);
      req.end(body && JSON.stringify(body));
    });
  const open = (p) =>
    new Promise((resolve) => {
      const events = [];
      const req = http.get({ port, host: '127.0.0.1', path: p }, (res) => {
        let buf = '';
        res.on('data', (c) => {
          buf += c;
          const parts = buf.split('\n\n');
          buf = parts.pop();
          for (const x of parts) if (x.startsWith('data: ')) events.push(JSON.parse(x.slice(6)));
        });
        resolve({ events, close: () => req.destroy() });
      });
      req.on('error', () => {});
    });
  const wait = () => new Promise((r) => setTimeout(r, 60));
  try {
    const made = await call('POST', '/api/games', { state: state(0) });
    assert.equal(made.status, 200);
    const { code } = made.body;
    assert.match(code, /^[BCDFGHJKMNPQRSTVWXZ]{4}$/);
    assert.equal(made.body.state.code, code);

    const other = await open(`/api/games/${code}/events?client=b`);
    const self = await open(`/api/games/${code}/events?client=a`);
    await wait();
    assert.equal(other.events[0].rev, 1, 'nieuwste stand meteen bij verbinden');

    const put = await call('PUT', `/api/games/${code.toLowerCase()}`, { rev: 1, state: state(1), client: 'a' });
    assert.deepEqual([put.status, put.body.rev], [200, 2]);
    await wait();
    assert.equal(other.events.at(-1).state.turn, 1);
    assert.equal(self.events.length, 1, 'eigen wijziging komt niet terug');

    const old = await call('PUT', `/api/games/${code}`, { rev: 1, state: state(9), client: 'b' });
    assert.deepEqual([old.status, old.body.rev, old.body.state.turn], [409, 2, 1]);
    assert.equal((await call('GET', `/api/games/${code}`)).body.state.turn, 1);
    assert.equal(JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'games', `${code}.json`), 'utf8')).rev, 2);

    assert.equal((await call('GET', '/api/games/ZZZZ')).status, 404);
    assert.equal((await call('GET', '/api/games/..%2f..%2fx')).status, 404);
    assert.equal((await call('POST', '/api/games', { state: { x: 1 } })).status, 400);
    other.close();
    self.close();
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});

test('bingo: antwoorden vanaf een telefoon veranderen de revisie niet', async () => {
  const { addAnswer, createSharedGame, listen, updateSharedGame } = await import('../src/games.js');
  const state = { sku: 'aaaa0001', mode: 'bingo', cat: 'year4', revealed: false, players: [{ name: 'A' }, { name: 'B' }], deck: { order: ['1'], pos: 0 } };
  const { code } = createSharedGame(state);
  const got = [];
  const stop = listen(code, 'x', (g) => got.push(g));
  assert.equal(addAnswer(code, { player: 1, round: 'r', value: ' 1988 ' }), 200);
  assert.deepEqual([got[0].rev, got[0].answers], [1, { 1: { round: 'r', value: '1988' } }]);
  for (const bad of [{ player: 2, round: 'r', value: '1' }, { player: 1, round: 'r', value: '' }, { player: '1', round: 'r', value: '1' }, undefined]) assert.equal(addAnswer(code, bad), 400);
  const r = updateSharedGame(code, 1, { ...state, revealed: true }, 'x');
  assert.equal(r.game.answers[1].value, '1988');
  assert.equal(addAnswer(code, { player: 1, round: 'r', value: '1990' }), 409);
  assert.equal(addAnswer('BBBB', { player: 1, round: 'r', value: '1990' }), 404);
  stop();
});

test('Match my Beat: kiezen vanaf een telefoon kan tot de uitslag', async () => {
  const { addAnswer, createSharedGame, listGames, updateSharedGame } = await import('../src/games.js');
  const state = { sku: 'own', mode: 'beat', phase: 'choose', revealed: false, winner: null, players: [{ name: 'A', score: 0 }, { name: 'B', score: 2 }], deck: { order: ['own'], pos: 0 } };
  const { code } = createSharedGame(state);
  assert.equal(addAnswer(code, { player: 1, round: 'r', value: '12' }), 200);
  updateSharedGame(code, 1, { ...state, phase: 'judge' }, 'x');
  assert.equal(addAnswer(code, { player: 0, round: 'j', value: '1' }), 200);
  updateSharedGame(code, 2, { ...state, phase: 'result', revealed: true }, 'x');
  assert.equal(addAnswer(code, { player: 0, round: 'j', value: '1' }), 409);
  assert.equal(listGames().find((g) => g.code === code).players[1].score, 2);
});

test('beëindigen: iedereen krijgt bericht, het spel is weg en herleeft niet', async () => {
  const { createSharedGame, endGame, endedGame, getGame, listGames, listen, updateSharedGame } = await import('../src/games.js');
  const state = { sku: 'aaaa0001', mode: 'guess', winner: null, players: [{ name: 'A', score: 0 }], deck: { order: ['1'], pos: 0 } };
  const { code } = createSharedGame(state);
  const got = [];
  const stop = listen(code, 'x', (g) => got.push(g));
  assert.equal(endGame(code), true);
  assert.deepEqual([got[0].rev, got[0].state.ended], [2, true]);
  assert.equal(getGame(code), null);
  assert.equal(fs.existsSync(path.join(process.env.DATA_DIR, 'games', `${code}.json`)), false);
  const late = updateSharedGame(code, 1, state, 'y');
  assert.deepEqual([late.status, late.game.state.ended, endedGame(code).rev], [409, true, 2]);
  assert.ok(!listGames().some((g) => g.code === code));
  assert.equal(endGame('ZZZZ'), false);
  stop();
});

test('gewonnen spel verdwijnt een kwartier nadat iedereen weg is', async (t) => {
  const { createSharedGame, getGame, listen } = await import('../src/games.js');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const make = (winner) => createSharedGame({ sku: 'aaaa0001', mode: 'guess', winner, players: [{ name: 'A', score: 3 }], deck: { order: ['1'], pos: 0 } }).code;
  const [won, open, watched] = [make(0), make(null), make(0)];
  for (const c of [won, open, watched]) listen(c, 'x', () => {})();
  listen(watched, 'y', () => {});
  t.mock.timers.tick(15 * 60 * 1000 + 1);
  assert.deepEqual([getGame(won), !!getGame(open), !!getGame(watched)], [null, true, true]);
});

test('verdwenen bestand geeft 404 en een pagina wordt nooit uit het geheugen gehaald', async () => {
  const pub = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-'));
  fs.writeFileSync(path.join(pub, 'speel.html'), 'ja');
  fs.writeFileSync(path.join(pub, 'index.html'), 'ja');
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', `
    const { app } = await import('${new URL('../src/index.js', import.meta.url).href}');
    const s = app.listen(0, async () => {
      const get = async (p) => { const r = await fetch('http://127.0.0.1:' + s.address().port + p); return [r.status, r.headers.get('cache-control')]; };
      console.log(JSON.stringify([await get('/assets/speel-oud.js'), await get('/speel'), await get('/iets')]));
      process.exit();
    });`], { env: { ...process.env, PUBLIC_DIR: pub, NODE_USE_ENV_PROXY: '' }, encoding: 'utf8' });
  assert.deepEqual(JSON.parse(run.stdout.trim().split('\n').at(-1)), [[404, null], [200, 'no-store'], [200, 'no-store']]);
});

test('bingo: na 25 seconden neemt de server geen antwoord meer aan, op zijn eigen klok', async (t) => {
  const { addAnswer, createSharedGame, getGame, updateSharedGame } = await import('../src/games.js');
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const state = { sku: 'aaaa0001', mode: 'bingo', cat: 'year4', revealed: false, startedAt: null, players: [{ name: 'A' }], deck: { order: ['1'], pos: 0 } };
  const { code } = createSharedGame(state);
  const say = (value) => addAnswer(code, { player: 0, round: 'r', value });
  t.mock.timers.tick(60_000);
  assert.equal(say('1980'), 200); // klok loopt nog niet
  updateSharedGame(code, 1, { ...state, startedAt: 5 }, 'x'); // telefoon met een klok die flink achterloopt
  t.mock.timers.tick(20_000);
  updateSharedGame(code, 2, { ...state, startedAt: 5, x: 1 }, 'x'); // andere wijziging: klok loopt door
  assert.equal(say('1981'), 200);
  t.mock.timers.tick(6_500);
  assert.equal(say('1982'), 410);
  assert.equal(getGame(code).answers[0].value, '1981');
  updateSharedGame(code, 3, { ...state, startedAt: 9 }, 'x'); // nieuwe kaart, nieuwe klok
  assert.equal(say('1983'), 200);
});

test('flying mic: antwoorden kan alleen zolang de opdracht open staat', async () => {
  const { addAnswer, createSharedGame, updateSharedGame } = await import('../src/games.js');
  const state = { sku: 'aaaa0001', mode: 'mic', mic: null, placing: false, revealed: false, winner: null, players: [{ name: 'A' }, { name: 'B' }], deck: { order: ['1'], pos: 0 } };
  const { code } = createSharedGame(state);
  const say = () => addAnswer(code, { player: 0, round: 'r', value: 'Vogue' });
  assert.equal(say(), 409);
  updateSharedGame(code, 1, { ...state, mic: { team: 0, color: 'pink' } }, 'x');
  assert.equal(say(), 200);
  updateSharedGame(code, 2, { ...state, mic: { team: 0, color: 'pink' }, placing: true }, 'x');
  assert.equal(say(), 409);
});

test('snelste vinger: alleen de eerste druk per poging telt', async () => {
  const { addAnswer, createSharedGame, getGame, updateSharedGame } = await import('../src/games.js');
  const state = { sku: 'aaaa0001', mode: 'buzz', turn: 0, open: false, out: [], revealed: false, winner: null, players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }], deck: { order: ['1'], pos: 0 } };
  const { code } = createSharedGame(state);
  const press = (player, round = 'r0') => addAnswer(code, { player, round, value: 'x' });
  assert.equal(press(1), 409); // de muziek speelt nog niet
  updateSharedGame(code, 1, { ...state, open: true }, 'x');
  assert.deepEqual([press(0), press(2), press(1), press(2)], [409, 200, 409, 200]);
  assert.deepEqual(Object.keys(getGame(code).answers), ['2']);
  updateSharedGame(code, 2, { ...state, open: true, out: [2] }, 'x');
  assert.deepEqual([press(3), press(2, 'r1'), press(3, 'r1'), press(1, 'r1')], [409, 409, 200, 409]);
});

test('dichtste bij het jaar: na de tijd geen antwoord meer', async (t) => {
  const { addAnswer, createSharedGame } = await import('../src/games.js');
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const { code } = createSharedGame({ sku: 'aaaa0001', mode: 'near', startedAt: 5, revealed: false, winner: null, players: [{ name: 'A' }], deck: { order: ['1'], pos: 0 } });
  const say = () => addAnswer(code, { player: 0, round: 'r', value: '1980' });
  assert.equal(say(), 200);
  t.mock.timers.tick(27_000);
  assert.equal(say(), 410);
});

test('top 2000: antwoorden bij de vragen (60 seconden) en bij de stelling', async (t) => {
  const { addAnswer, createSharedGame, updateSharedGame } = await import('../src/games.js');
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const state = { sku: 'top2000', mode: 'top', phase: 'ask', startedAt: 5, revealed: false, winner: null, players: [{ name: 'A' }], deck: { order: ['1'], pos: 0 } };
  const { code } = createSharedGame(state);
  const say = (value) => addAnswer(code, { player: 0, round: 'r', value });
  assert.equal(say('x'.repeat(250)), 200);
  assert.equal(say('x'.repeat(400)), 400);
  t.mock.timers.tick(30_000);
  assert.equal(say('x'), 200);
  t.mock.timers.tick(40_000);
  assert.equal(say('x'), 410);
  updateSharedGame(code, 1, { ...state, phase: 'check', revealed: true }, 'c');
  assert.equal(say('x'), 409);
  updateSharedGame(code, 2, { ...state, phase: 'fact', startedAt: null }, 'c');
  assert.equal(say('ja'), 200);
});

test('tekening: alleen het team dat tekent, komt live door en verdwijnt bij de volgende opdracht', async () => {
  const { addDrawing, createSharedGame, drawingOf, listen, updateSharedGame } = await import('../src/games.js');
  const state = { sku: 'party', mode: 'party', phase: 'run', turn: 1, task: { cat: 'draw', card: 3, key: 'k1' }, winner: null, players: [{ name: 'A' }, { name: 'B' }], deck: { order: [], pos: 0 } };
  const { code } = createSharedGame(state);
  const got = [];
  const stop = listen(code, 'tv', () => {}, (e, d) => got.push([e, d]));
  const line = { player: 1, round: 'k1', stroke: 0, points: [1, 2, 3, 4] };
  assert.equal(addDrawing(code, { ...line, player: 0 }), 409);
  assert.equal(addDrawing(code, { ...line, points: [1, 2000] }), 400);
  assert.equal(addDrawing(code, { ...line, stroke: 4 }), 400);
  assert.deepEqual([addDrawing(code, line), addDrawing(code, { ...line, points: [5, 6] })], [200, 200]);
  assert.deepEqual(drawingOf(code), { round: 'k1', strokes: [[1, 2, 3, 4, 5, 6]] });
  assert.deepEqual(got[1], ['draw', { round: 'k1', stroke: 0, points: [5, 6] }]);
  addDrawing(code, { player: 1, round: 'k1', clear: true });
  assert.deepEqual(drawingOf(code).strokes, []);
  updateSharedGame(code, 1, { ...state, task: { ...state.task, key: 'k2' } }, 'x');
  assert.equal(drawingOf(code), null);
  assert.equal(addDrawing(code, line), 409);
  stop();
});
