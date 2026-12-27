import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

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
