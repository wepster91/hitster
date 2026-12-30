import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSku, parseSongsJson, skuFromFilename, hitsterLink, searchArtist } from '../src/gameset.js';

const card = { card_number: '00224', spotify: '0HjeuAy5DCzkwmODn3tYpT', album: 'Five', artists: ['Five'], title: "Got the Feelin' - Radio Edit" };

test('gameset: kaart wordt een nummer, gesorteerd op kaartnummer', () => {
  const r = parseSongsJson(JSON.stringify([card, { ...card, card_number: '00002', artists: ['A', 'B'] }]), 'aaaa0078');
  assert.equal(r.kind, 'gameset');
  assert.deepEqual(r.songs.map((s) => s.cardNumber), ['00002', '00224']);
  const s = r.songs[1];
  assert.equal(s.name, "Got the Feelin'");
  assert.equal(s.artist, 'Five');
  assert.equal(s.year, null);
  assert.equal(s.link, 'https://open.spotify.com/track/0HjeuAy5DCzkwmODn3tYpT');
  assert.equal(hitsterLink(s), 'http://www.hitstergame.com/nl/aaaa0078/00224');
  assert.equal(r.songs[0].artist, 'A, B');
  assert.equal(searchArtist(r.songs[0]), 'A');
  assert.equal(searchArtist({ ...r.songs[0], artist: 'C' }), 'C');
});

test('losse kaart, BOM en kapotte kaarten', () => {
  assert.equal(parseSongsJson('\uFEFF' + JSON.stringify(card)).songs.length, 1);
  assert.equal(hitsterLink(parseSongsJson(JSON.stringify(card)).songs[0]), null);
  assert.equal(parseSongsJson(JSON.stringify([card, { ...card, spotify: 'x' }, null])).skipped, 2);
  assert.throws(() => parseSongsJson('{oeps'), /Geen geldige JSON/);
  assert.throws(() => parseSongsJson('[]'), /Geen kaarten/);
});

test('songs.json blijft werken en behoudt kaartgegevens', () => {
  const r = parseSongsJson(JSON.stringify([
    { name: 'X', artist: 'Y', year: 1987, link: 'https://open.spotify.com/track/4PTG3Z6ehGkBFwjybzWkR8' },
    { name: 'Z', artist: 'Q', year: 1998, link: '', sku: 'aaaa0078', card_number: '00224' },
  ]));
  assert.equal(r.kind, 'songs');
  assert.equal(r.songs[0].id, '4PTG3Z6ehGkBFwjybzWkR8');
  assert.equal(r.songs[0].year, 1987);
  assert.equal(r.songs[1].id, 'g-aaaa0078-00224');
});

test('SKU uit bestandsnaam', () => {
  assert.equal(skuFromFilename('aaaa0078.json'), 'aaaa0078');
  assert.equal(skuFromFilename('aaaa0078 (1).json'), 'aaaa0078');
  assert.equal(skuFromFilename('songs.json'), null);
  assert.equal(normalizeSku(' AAAA0078 '), 'aaaa0078');
  assert.equal(normalizeSku('78'), null);
});

test('top 2000: QR-code naar de echte kaart, anders naar Spotify', async () => {
  const { cueCode, parseSongsJson: parse } = await import('../src/gameset.js');
  const id = 'A'.repeat(22);
  const { songs } = parse(JSON.stringify([{ card_number: '00001', spotify: id, title: 'X', artists: ['Y'], hitster: 'aaaa0078/00225' }, { card_number: '00002', spotify: 'B'.repeat(22), title: 'Z', artists: ['Y'] }]), 'top2000');
  assert.deepEqual(cueCode(songs[0]), { kind: 'hitster', link: 'http://www.hitstergame.com/nl/aaaa0078/00225' });
  assert.deepEqual(cueCode(songs[1]), { kind: 'spotify', link: `https://open.spotify.com/track/${'B'.repeat(22)}` });
  assert.equal(cueCode({ sku: 'aaaa0001', cardNumber: '00003' }).link, 'http://www.hitstergame.com/nl/aaaa0001/00003');
});
