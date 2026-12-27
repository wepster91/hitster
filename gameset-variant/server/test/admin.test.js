import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'hitster-admin-'));
const state = { sku: 'aaaa0001', mode: 'guess', players: [{ name: 'A', score: 2 }], deck: { order: ['1'], pos: 0 }, winner: null };

test('beheer: wachtwoord, aanmelden en opruimen', async () => {
  const { app } = await import('../src/index.js');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (method, p, body, withCookie = true) => {
    const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(withCookie && cookie ? { cookie } : {}) }, body: body && JSON.stringify(body) });
    return { status: r.status, body: await r.json(), set: r.headers.get('set-cookie') };
  };
  const stop = new AbortController();
  try {
    assert.deepEqual((await call('GET', '/api/admin/status')).body, { configured: false, loggedIn: false });
    assert.equal((await call('GET', '/api/admin/games')).status, 401);
    assert.equal((await call('POST', '/api/admin/setup', { password: 'kort' })).status, 400);
    const setup = await call('POST', '/api/admin/setup', { password: 'test-wachtwoord' });
    assert.equal(setup.status, 200);
    assert.match(setup.set, /HttpOnly/);
    assert.match(setup.set, /SameSite=Strict/);
    cookie = setup.set.split(';')[0];
    assert.equal(fs.readFileSync(path.join(process.env.DATA_DIR, 'admin.json'), 'utf8').includes('test-wachtwoord'), false);
    assert.equal((await call('POST', '/api/admin/setup', { password: 'een-ander-wachtwoord' }, false)).status, 409);

    const a = (await call('POST', '/api/games', { state })).body.code;
    const b = (await call('POST', '/api/games', { state })).body.code;
    await fetch(`${base}/api/games/${b}/events?client=x`, { signal: stop.signal });
    const rows = (await call('GET', '/api/admin/games')).body.games;
    assert.deepEqual(rows.map((g) => [g.code, g.devices]).sort(), [[a, 0], [b, 1]].sort());
    assert.equal('deck' in rows[0], false);

    assert.equal((await call('POST', '/api/admin/games/remove', { codes: [a] }, false)).status, 401);
    const r = await call('POST', '/api/admin/games/remove', { codes: [a, b, '../admin', null] });
    assert.deepEqual(r.body.removed, [a], 'verbonden spel blijft staan');
    assert.deepEqual(r.body.games.map((g) => g.code), [b]);
    assert.equal(fs.existsSync(path.join(process.env.DATA_DIR, 'games', `${a}.json`)), false);
    assert.equal((await call('GET', `/api/games/${a}`)).status, 404);

    assert.equal((await call('POST', '/api/admin/logout')).status, 200);
    assert.equal((await call('GET', '/api/admin/games')).status, 401, 'oude cookie werkt niet meer');
    const good = await call('POST', '/api/admin/login', { password: 'test-wachtwoord' });
    assert.equal(good.status, 200);
    const wrong = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/api/admin/login', { password: 'fout' })));
    assert.deepEqual(wrong.map((w) => w.status).sort(), [401, 401, 401, 401, 401, 429, 429, 429]);
    assert.equal((await call('POST', '/api/admin/login', { password: 'test-wachtwoord' })).status, 429);
  } finally {
    stop.abort();
    server.closeAllConnections?.();
    server.close();
  }
});
