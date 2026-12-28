import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestMatch, previewFor } from '../src/previews.js';

const P = 'https://cdnt-preview.dzcdn.net/api/1/1/x.mp3?hdnea=exp=1';
const hit = (id, artist, title, more = {}) => ({ id, title, artist: { name: artist }, album: { title: '' }, preview: `${P}&n=${id}`, ...more });

test('fragment: zelfde artiest en titel, geen karaoke, live of ander nummer', () => {
  const list = [hit(1, 'Karaoke Band', 'True Colors'), hit(2, 'Cyndi Lauper', 'True Colors (Live)', { title_version: '(Live)' }), hit(3, 'Cyndi Lauper', 'True Colors Medley'), hit(4, 'Cyndi Lauper', 'True Colors (2009 Remaster)')];
  assert.equal(bestMatch(list, 'True Colors', ['Cyndi Lauper']).id, 4);
  assert.equal(bestMatch([list[0], list[2]], 'True Colors', ['Cyndi Lauper']), null);
  assert.equal(bestMatch([hit(5, 'Beyoncé', 'Déjà Vu (feat. Jay-Z)')], 'Deja Vu', ['Beyonce']).id, 5);
  assert.equal(bestMatch([hit(6, 'Cyndi Lauper', 'True Colors', { preview: '' })], 'True Colors', ['Cyndi Lauper']), null);
  assert.equal(bestMatch([hit(7, 'Cyndi Lauper', 'True Colors', { preview: 'https://example.com/x.mp3' })], 'True Colors', ['Cyndi Lauper']), null);
});

test('fragment: onthoudt het nummer, maar haalt elke keer een verse link', async () => {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    const body = String(url).includes('/track/9') ? hit(9, 'A', 'B', { preview: `${P}&vers` }) : { data: String(url).includes('Niks') ? [] : [hit(9, 'A', 'B')] };
    return new Response(JSON.stringify(body));
  };
  try {
    const card = { spotify: 's1', title: 'B', artists: ['A'] };
    assert.match(await previewFor(card), /n=9$/);
    assert.match(await previewFor(card), /vers$/);
    assert.equal(calls.length, 2);
    assert.equal(await previewFor({ spotify: 's2', title: 'Niks', artists: ['A'] }), null);
    assert.equal(await previewFor({ spotify: 's2', title: 'Niks', artists: ['A'] }), null);
    assert.equal(calls.length, 4);
    globalThis.fetch = async () => new Response('', { status: 500 });
    await assert.rejects(previewFor({ spotify: 's3', title: 'B', artists: ['A'] }));
  } finally {
    globalThis.fetch = real;
  }
});
