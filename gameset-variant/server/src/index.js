import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseInput, scrapeCollection, apiCollection, getTrack, trackMetaWithLog } from './spotify.js';
import { lookupYear, yearFromItunes, yearFromMusicBrainz, appleMusicLink } from './years.js';
import { addDrawing, boxOf, drawingOf, addAnswer, createSharedGame, endGame, endedGame, gamesFull, getGame, listen, normalizeCode, updateSharedGame } from './games.js';
import { admin, loggedIn, requireAdmin, setupCode } from './admin.js';
import { allow, tooMany } from './limit.js';
import { previewFor } from './previews.js';
import { box } from './box.js';
import { sounds } from './sounds.js';
import { reportProblem } from './problems.js';
import { TOP_SKU, topCard, topFact, topGameset, topSummary } from './top2000.js';
import { SPOTIFY_ID, cardFor, getGameset, listGamesets, storeYears, yearFor } from './gamesets.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const ENV_ID = process.env.SPOTIFY_CLIENT_ID || '';
const ENV_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';
const MAX_TRACKS = Number(process.env.MAX_TRACKS) || 1000;

const publicDir = process.env.PUBLIC_DIR || path.resolve(__dirname, '../public');

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin' });
  next();
});

/** Adressen op het thuisnetwerk; virtuele netwerkkaarten achteraan. */
function lanAddresses() {
  const virtual = /virtual|vmware|vbox|hyper-v|wsl|vethernet|docker|tailscale|wireguard|^br-|^veth/i;
  const list = Object.entries(os.networkInterfaces()).flatMap(([name, addrs]) =>
    (addrs || []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, address: a.address })),
  );
  const rank = (a) => (virtual.test(a.name) || a.address.startsWith('192.168.56.') || a.address.startsWith('169.254.') ? 2 : a.address.startsWith('192.168.') ? 0 : 1);
  return list.sort((a, b) => rank(a) - rank(b));
}

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    console.error(`[${req.method} ${req.path}]`, err.message);
    res.status(err.status === 404 ? 404 : 502).json({ error: err.message });
  });

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// De netwerkadressen zijn alleen nodig op de pc zelf (QR-code om mee te doen).
app.get('/api/config', (req, res) =>
  res.json({ spotifyApiConfigured: Boolean(ENV_ID && ENV_SECRET), maxTracks: MAX_TRACKS, beat: true, preview: true, end: true, lan: /^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(req.hostname || '') ? lanAddresses().map((a) => a.address) : [] }),
);

// De kaartengenerator (/) en het wijzigen van jaartallen: alleen na aanmelden.
app.use(['/api/resolve', '/api/track', '/api/year', '/api/years', '/api/apple', '/api/debug'], requireAdmin);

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

// ---------- mobiele speelpagina ----------
app.get('/api/gamesets', wrap(async (_req, res) => res.json([topSummary(), ...listGamesets()])));

app.get(
  '/api/gamesets/:sku',
  wrap(async (req, res) => {
    const g = req.params.sku === TOP_SKU ? topGameset() : getGameset(req.params.sku);
    if (!g) return res.status(404).json({ error: 'Editie niet gevonden' });
    res.json(g);
  }),
);

// Waar of niet waar bij een nummer uit de Top 2000.
app.get('/api/top2000/fact/:pos', (req, res) => {
  const fact = topFact(Number(req.params.pos));
  return fact ? res.json(fact) : res.status(404).json({ error: 'Dit nummer zit niet in het spel' });
});

app.post(
  '/api/card-year/:id',
  wrap(async (req, res) => {
    if (!SPOTIFY_ID.test(req.params.id)) return res.status(400).json({ error: 'Ongeldig track-id' });
    if (!allow('year', req, 120, 60_000)) return tooMany(res);
    // Titel en artiest uit de kaartlijst zelf, niet uit het verzoek.
    const card = cardFor(req.params.id) || topCard(req.params.id);
    if (!card) return res.status(404).json({ error: 'Deze kaart zit in geen enkele editie' });
    if (card.year) return res.json({ year: card.year, source: 'Top 2000' });
    res.json(await yearFor(card.spotify, card.title, card.artists?.[0] || ''));
  }),
);

// Fragment om in de browser af te spelen. Titel en artiest gaan niet mee, dan valt er niets te spieken.
app.get(
  '/api/preview/:id',
  wrap(async (req, res) => {
    if (!SPOTIFY_ID.test(req.params.id)) return res.status(400).json({ error: 'Ongeldig track-id' });
    if (!allow('preview', req, 120, 60_000)) return tooMany(res);
    const card = cardFor(req.params.id) || topCard(req.params.id);
    const url = card && (await previewFor(card));
    if (!url) return res.status(404).json({ error: 'Van dit nummer is geen fragment' });
    res.set('Cache-Control', 'no-store').json({ url });
  }),
);

app.post('/api/years', wrap(async (req, res) => res.json({ changed: storeYears(req.body) })));

// ---------- gedeelde spellen ----------
// clock: hoeveel milliseconden de Bingo-klok al loopt, zodat hij op elk toestel gelijk staat.
/** Welke versie van de speelpagina hier staat; een toestel met een oudere versie ververst zichzelf. */
let build = { at: 0, name: null };
function currentBuild() {
  if (Date.now() - build.at > 5000) {
    let name = null;
    try {
      name = fs.readFileSync(path.join(publicDir, 'speel.html'), 'utf8').match(/<script type="module"[^>]*src="([^"]+)"/)?.[1] ?? null;
    } catch {
      /* geen gebouwde pagina */
    }
    build = { at: Date.now(), name };
  }
  return build.name;
}

const publicGame = ({ code, rev, state, answers, clockAt }) => ({ code, rev, state, answers: answers || {}, clock: clockAt ? Date.now() - clockAt : null, build: currentBuild() });
const notFound = (res) => res.status(404).json({ error: 'Geen spel gevonden met deze code' });

app.post(
  '/api/games',
  wrap(async (req, res) => {
    if (!allow('new', req, 30, 600_000)) return tooMany(res);
    if (gamesFull()) return res.status(503).json({ error: 'Er zijn te veel spellen bewaard op deze server' });
    const game = createSharedGame(req.body?.state, loggedIn(req));
    if (!game) return res.status(400).json({ error: 'Ongeldig spel' });
    res.json(publicGame(game));
  }),
);

app.get(
  '/api/games/:code',
  wrap(async (req, res) => {
    const code = normalizeCode(req.params.code);
    const game = code && getGame(code);
    if (!game) return allow('code', req, 30, 60_000) ? notFound(res) : tooMany(res); // geen codes raden
    res.set('Cache-Control', 'no-store').json(publicGame(game));
  }),
);

// Eigen antwoord en hints bij het kaartje van nu, voor de spelleider.
app.get(
  '/api/games/:code/box',
  wrap(async (req, res) => {
    const code = normalizeCode(req.params.code);
    if (!code || !getGame(code)) return allow('code', req, 30, 60_000) ? notFound(res) : tooMany(res);
    res.set('Cache-Control', 'no-store').json(boxOf(code) || {});
  }),
);

app.put(
  '/api/games/:code',
  wrap(async (req, res) => {
    const code = normalizeCode(req.params.code);
    if (!code) return notFound(res);
    const { rev, state, client } = req.body || {};
    if (!getGame(code)) {
      if (!allow('new', req, 30, 600_000)) return tooMany(res);
      if (gamesFull()) return res.status(503).json({ error: 'Er zijn te veel spellen bewaard op deze server' });
    }
    const r = updateSharedGame(code, rev, state, client);
    if (r.status === 400) return res.status(400).json({ error: 'Ongeldig spel' });
    res.status(r.status).json(r.status === 200 ? { code, rev: r.game.rev } : publicGame(r.game));
  }),
);

// Wie de spelcode heeft, speelt mee en mag het spel ook beëindigen.
app.post(
  '/api/games/:code/end',
  wrap(async (req, res) => {
    const code = normalizeCode(req.params.code);
    if (code && endGame(code)) return res.json({ ok: true });
    return allow('code', req, 30, 60_000) ? notFound(res) : tooMany(res);
  }),
);

// Storingen op telefoons (leeg scherm, fout in de pagina), om de oorzaak te kunnen vinden.
app.post('/api/problem', (req, res) => {
  if (allow('problem', req, 20, 60_000)) reportProblem(req.body, req.get('user-agent'));
  res.status(204).end();
});

app.use('/api/admin', admin);
app.use('/api/sounds', sounds);
app.use('/api/box', box);

// Live meekijken (server-sent events).
const MAX_STREAMS = 500;
let streams = 0;
app.post(
  '/api/games/:code/answer',
  wrap(async (req, res) => {
    if (!allow('answer', req, 300, 60_000)) return tooMany(res);
    const code = normalizeCode(req.params.code);
    const status = code ? addAnswer(code, req.body) : 404;
    if (status === 404) return notFound(res);
    res.status(status).json(status === 200 ? { ok: true } : { error: { 409: 'Te laat, het antwoord is al te zien', 410: 'De tijd is om' }[status] || 'Ongeldig antwoord' });
  }),
);

// Live meetekenen bij Party & Co.
app.post('/api/games/:code/draw', (req, res) => {
  if (!allow('draw', req, 1500, 60_000)) return tooMany(res);
  const code = normalizeCode(req.params.code);
  const status = code ? addDrawing(code, req.body) : 404;
  return status === 404 ? notFound(res) : res.status(status).json(status === 200 ? { ok: true } : { error: 'Tekenen kan nu niet' });
});

app.get('/api/games/:code/events', (req, res) => {
  const code = normalizeCode(req.params.code);
  if (!code) return notFound(res);
  if (streams >= MAX_STREAMS || !allow('events', req, 300, 60_000)) return tooMany(res);
  if (!getGame(code) && !allow('code', req, 30, 60_000)) return tooMany(res);
  streams++;
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const send = (game) => res.write(`data: ${JSON.stringify(publicGame(game))}\n\n`);
  const game = getGame(code) || endedGame(code);
  if (game) send(game);
  else res.write(': wacht\n\n');
  const emit = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const drawing = drawingOf(code);
  if (drawing) emit('draw', drawing); // later aangesloten: de hele tekening tot nu toe
  const stop = listen(code, String(req.query.client || ''), send, emit);
  // Hartslag met het revisienummer: zo merkt een toestel dat het iets heeft gemist of niets meer ontvangt.
  const pulse = () => res.write(`event: beat\ndata: ${(getGame(code) || endedGame(code))?.rev ?? 0}\n\n`);
  const beat = setInterval(pulse, 8_000);
  req.on('close', () => {
    streams--;
    clearInterval(beat);
    stop();
  });
});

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
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, { maxAge: '1h', index: false }));
  // De pagina's verwijzen naar bestanden van één versie: nooit een oude pagina hergebruiken na een
  // update, en een verdwenen bestand is echt weg (anders krijgt een telefoon HTML als script: leeg scherm).
  const page = (name) => (_req, res) => res.set('Cache-Control', 'no-store').sendFile(path.join(publicDir, name), { cacheControl: false });
  app.use('/assets', (_req, res) => res.status(404).type('text').send('Niet gevonden'));
  app.get('/speel', page('speel.html'));
  app.get('/admin', page('admin.html'));
  app.get(/^\/(?!api\/).*/, page('index.html'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app
    .listen(PORT, () => {
      console.log(`Hitster app luistert op http://0.0.0.0:${PORT}`);
      console.log('\nMobiel spelen, op hetzelfde wifi-netwerk:');
      for (const { name, address } of lanAddresses()) console.log(`  http://${address}:${PORT}/speel   (${name})`);
      console.log(`\nBeheer (lopende spellen en codes):\n  http://localhost:${PORT}/admin`);
      const code = setupCode();
      if (code) console.log(`  Eenmalige code om een wachtwoord te kiezen: ${code}`);
    })
    .on('error', (e) => {
      if (e.code === 'EADDRINUSE') {
        console.error(`\nPoort ${PORT} is al in gebruik — er draait waarschijnlijk nog een oudere versie van de app.`);
        console.error('Sluit dat venster (of stop node.exe in Taakbeheer) en start opnieuw.\n');
      } else console.error(e);
      process.exit(1);
    });
}
