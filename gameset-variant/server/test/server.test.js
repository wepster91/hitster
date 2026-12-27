// Offline tests: fetch is mocked with fixtures shaped like real Spotify /
// iTunes / MusicBrainz responses.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sanitizeName } from '../src/sanitize.js';
import { parseInput } from '../src/spotify.js';

const T1 = '4PTG3Z6ehGkBFwjybzWkR8';
const T2 = '0Bo5fjMtTfCD8vHGebivqc';
const PL = '37i9dQZF1DXcBWIGoYBM5M';

const trackHtml = (title, desc, date) => `<html><head>
<meta property="og:title" content="${title}"/>
<meta property="og:description" content="${desc}"/>
<meta name="music:release_date" content="${date}"/>
<meta property="og:image" content="https://i.scdn.co/image/abc"/>
</head></html>`;

const calls = [];
before(() => {
  globalThis.fetch = async (url) => {
    url = String(url);
    calls.push(url);
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
    if (url.includes(`/embed/playlist/${PL}`))
      return new Response(`<script>{"uri":"spotify:track:${T1}"},{"uri":"spotify:track:${T2}"},{"uri":"spotify:track:${T1}"}</script>`);
    if (url.endsWith(`/track/${T1}`))
      return new Response(trackHtml('Never Gonna Give You Up - Remastered 2022', 'Rick Astley · Whenever You Need Somebody · Song · 2022', '2022-05-06'));
    if (url.endsWith(`/track/${T2}`))
      return new Response(trackHtml('Obscure Song', 'Nobody · Album · Song · 1999', '1999-01-01'));
    if (url.includes('itunes.apple.com')) {
      if (url.includes('Rick'))
        return json({ results: [
          { artistName: 'Some Cover Band', trackName: 'Never Gonna Give You Up', releaseDate: '1970-01-01T00:00:00Z', trackViewUrl: 'https://music.apple.com/nl/album/x/1?i=1&uo=4' },
          { artistName: 'Rick Astley', trackName: 'Never Gonna Give You Up (Karaoke Version)', releaseDate: '1980-07-27T07:00:00Z', trackViewUrl: 'https://music.apple.com/nl/album/k/2?i=2&uo=4' },
          { artistName: 'Rick Astley', trackName: 'Together Forever', releaseDate: '1987-07-27T07:00:00Z', trackViewUrl: 'https://music.apple.com/nl/album/t/3?i=3&uo=4' },
          { artistName: 'Rick Astley', trackName: 'Never Gonna Give You Up - 2022 Remaster', releaseDate: '2022-01-01T07:00:00Z', trackViewUrl: 'https://music.apple.com/nl/album/r/5?i=5&uo=4' },
          { artistName: 'Rick Astley', trackName: 'Never Gonna Give You Up', trackId: 1559523359, collectionId: 1559523357, releaseDate: '1987-07-27T07:00:00Z', trackViewUrl: 'https://music.apple.com/nl/album/whenever/4?i=1559523359&uo=4' },
        ] });
      return json({ results: [] });
    }
    if (url.includes('musicbrainz.org'))
      return json({ recordings: [{ releases: [{ date: '2001-03-01' }, { date: '2005' }] }] });
    return new Response('not found', { status: 404 });
  };
});

test('sanitizeName strips version suffixes', () => {
  assert.equal(sanitizeName('Never Gonna Give You Up - Remastered 2022'), 'Never Gonna Give You Up');
  assert.equal(sanitizeName('Song (feat. Someone)'), 'Song');
  assert.equal(sanitizeName('Hello [Live at Wembley]'), 'Hello');
  assert.equal(sanitizeName('Song - Radio Edit'), 'Song');
  assert.equal(sanitizeName('Alive'), 'Alive');
});

test('parseInput handles links, intl prefix, URIs and dedupe', () => {
  const r = parseInput(`https://open.spotify.com/track/${T1}?si=abc
https://open.spotify.com/intl-nl/track/${T2}
spotify:track:${T1}
https://open.spotify.com/playlist/${PL}?si=x`);
  assert.deepEqual(r.tracks, [T1, T2]);
  assert.deepEqual(r.collections, [{ type: 'playlist', id: PL }]);
});

test('API: resolve playlist + fetch tracks with year logic', async () => {
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'hitster-api-'));
  process.env.DATA_DIR = DATA;
  const { app } = await import('../src/index.js');
  const { setupCode } = await import('../src/admin.js');
  let cookie = '';
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    // node:http for the local call so the fetch mock isn't hit
    const local = async (path, opts = {}) => {
      const http = await import('node:http');
      return new Promise((resolve, reject) => {
        const req = http.request(base + path, { method: opts.method || 'GET', headers: { 'content-type': 'application/json', cookie } }, (res) => {
          if (res.headers['set-cookie']) cookie = res.headers['set-cookie'][0].split(';')[0];
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
        });
        req.on('error', reject);
        if (opts.body) req.write(JSON.stringify(opts.body));
        req.end();
      });
    };

    // de kaartengenerator werkt alleen na aanmelden
    assert.equal((await local(`/api/track/${T1}`)).status, 401);
    assert.equal((await local('/api/admin/setup', { method: 'POST', body: { password: 'test-wachtwoord', code: setupCode() } })).status, 200);

    const r = await local('/api/resolve', { method: 'POST', body: { input: `https://open.spotify.com/playlist/${PL}` } });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.trackIds, [T1, T2]);

    const a = await local(`/api/track/${T1}`);
    assert.equal(a.body.name, 'Never Gonna Give You Up');
    assert.equal(a.body.artist, 'Rick Astley');
    assert.equal(a.body.year, 1987, 'iTunes result of the same artist wins over the cover band');
    assert.equal(a.body.yearSource, 'iTunes');
    assert.equal(a.body.appleLink, 'https://music.apple.com/nl/album/1559523357?i=1559523359', 'exact title, same artist, no karaoke');

    const b = await local(`/api/track/${T2}`);
    assert.equal(b.body.year, 1999, 'earlier Spotify year beats later MusicBrainz year');
    assert.equal(b.body.yearSource, 'Spotify');
    assert.equal(b.body.appleLink, null, 'no Apple link when iTunes has no match');

    const bad = await local('/api/track/nope');
    assert.equal(bad.status, 400);
  } finally {
    server.close();
  }
});
