import { test } from 'node:test';
import assert from 'node:assert/strict';

const ID = '5a2SowGlx2JnmavfrZQZAL';
const next = { props: { pageProps: { state: { data: { entity: {
  type: 'track', name: 'Dancing Queen', uri: `spotify:track:${ID}`,
  artists: [{ name: 'ABBA', uri: 'spotify:artist:x' }],
  releaseDate: { isoString: '1976-08-16T00:00:00Z' },
  visualIdentity: { image: [{ url: 'https://i.scdn.co/img' }] },
} } } } } };

test('falls back to embed __NEXT_DATA__ when the page has no OpenGraph tags', async () => {
  const seenUA = [];
  globalThis.fetch = async (url, opts) => {
    url = String(url);
    seenUA.push(opts?.headers?.['User-Agent']);
    if (url.includes('/embed/track/'))
      return new Response(`<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(next)}</script></html>`);
    if (url.includes('/track/')) return new Response('<html><head><title>Spotify</title></head><body><div id="root"></div></body></html>');
    if (url.includes('itunes')) return new Response(JSON.stringify({ results: [] }));
    if (url.includes('musicbrainz')) return new Response(JSON.stringify({ recordings: [] }));
    return new Response('', { status: 404 });
  };
  const { trackMetaWithLog, getTrack } = await import('../src/spotify.js');
  const { meta, log } = await trackMetaWithLog(ID);
  assert.equal(meta.artist, 'ABBA');
  assert.equal(meta.title, 'Dancing Queen');
  assert.equal(meta.spotifyYear, 1976);
  assert.equal(log[0].ok, false);
  assert.equal(seenUA[0], 'Mozilla/5.0');
  const song = await getTrack(ID);
  assert.equal(song.year, 1976);
  assert.equal(song.yearSource, 'Spotify');
});
