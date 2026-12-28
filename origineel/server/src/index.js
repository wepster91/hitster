import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseInput, scrapeCollection, apiCollection, getTrack, trackMetaWithLog } from './spotify.js';
import { lookupYear, yearFromItunes, yearFromMusicBrainz, appleMusicLink } from './years.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const ENV_ID = process.env.SPOTIFY_CLIENT_ID || '';
const ENV_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';
const MAX_TRACKS = Number(process.env.MAX_TRACKS) || 1000;

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    console.error(`[${req.method} ${req.path}]`, err.message);
    res.status(err.status === 404 ? 404 : 502).json({ error: err.message });
  });

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/config', (_req, res) =>
  res.json({ spotifyApiConfigured: Boolean(ENV_ID && ENV_SECRET), maxTracks: MAX_TRACKS }),
);

// Turn pasted text into a flat, de-duplicated list of track ids.
app.post(
  '/api/resolve',
  wrap(async (req, res) => {
    const { input = '', clientId, clientSecret } = req.body || {};
    const { tracks, collections } = parseInput(String(input));
    const id = clientId || ENV_ID;
    const secret = clientSecret || ENV_SECRET;
    const warnings = [];
    const all = [...tracks];

    for (const c of collections) {
      let ids = [];
      if (id && secret) {
        try {
          ids = await apiCollection(c.type, c.id, id, secret);
        } catch (e) {
          warnings.push(`${e.message} — val terug op scrapen.`);
        }
      }
      if (!ids.length) {
        try {
          ids = await scrapeCollection(c.type, c.id);
        } catch (e) {
          warnings.push(`${c.type} ${c.id}: ${e.message}${e.status === 404 ? ' (is de playlist openbaar?)' : ''}`);
        }
        if (ids.length >= 100 && !(id && secret)) {
          warnings.push(
            `${c.type === 'album' ? 'Album' : 'Playlist'}: zonder Spotify API-sleutel lukt het ophalen van max. ~100 nummers. Plak de losse tracklinks voor de rest.`,
          );
        }
      }
      if (!ids.length) warnings.push(`Geen nummers gevonden in ${c.type} ${c.id}.`);
      for (const t of ids) if (!all.includes(t)) all.push(t);
    }

    if (all.length > MAX_TRACKS) {
      warnings.push(`Afgekapt op ${MAX_TRACKS} nummers.`);
      all.length = MAX_TRACKS;
    }
    res.json({ trackIds: all, warnings });
  }),
);

app.get(
  '/api/track/:id',
  wrap(async (req, res) => {
    if (!/^[A-Za-z0-9]{22}$/.test(req.params.id)) return res.status(400).json({ error: 'Ongeldig track-id' });
    res.json(await getTrack(req.params.id));
  }),
);

// Re-run the year lookup after the user corrected artist/title.
app.post(
  '/api/year',
  wrap(async (req, res) => {
    const { title = '', artist = '' } = req.body || {};
    if (!title || !artist) return res.status(400).json({ error: 'title en artist zijn verplicht' });
    res.json(await lookupYear(String(title), String(artist), null));
  }),
);

// Apple Music link for a song (waits out iTunes rate limits, so can be slow).
app.post(
  '/api/apple',
  wrap(async (req, res) => {
    const { title = '', artist = '' } = req.body || {};
    if (!title || !artist) return res.status(400).json({ error: 'title en artist zijn verplicht' });
    res.json(await appleMusicLink(String(title), String(artist), { wait: true }));
  }),
);

// Diagnostics: shows what each Spotify strategy and each year source returns.
// e.g. /api/debug/track/4PTG3Z6ehGkBFwjybzWkR8
app.get(
  '/api/debug/track/:id',
  wrap(async (req, res) => {
    const { meta, log } = await trackMetaWithLog(req.params.id);
    const years = meta
      ? {
          itunes: await yearFromItunes(meta.title, meta.artist),
          musicbrainz: await yearFromMusicBrainz(meta.title, meta.artist),
          appleMusic: await appleMusicLink(meta.title, meta.artist),
        }
      : null;
    res.json({ meta, log, years });
  }),
);

// Serve the built frontend (copied to server/public in the Docker image).
const publicDir = process.env.PUBLIC_DIR || path.resolve(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, { maxAge: '1h', index: false }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app
    .listen(PORT, () => console.log(`Hitster app luistert op http://0.0.0.0:${PORT}`))
    .on('error', (e) => {
      if (e.code === 'EADDRINUSE') {
        console.error(`\nPoort ${PORT} is al in gebruik — er draait waarschijnlijk nog een oudere versie van de app.`);
        console.error('Sluit dat venster (of stop node.exe in Taakbeheer) en start opnieuw.\n');
      } else console.error(e);
      process.exit(1);
    });
}
