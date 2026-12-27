// Beheer (/admin): wachtwoord, aanmelden en spellen opruimen.
// Het wachtwoord wordt bij het eerste bezoek gekozen en alleen versleuteld
// (scrypt) bewaard in data/admin.json. Vergeten? Verwijder dat bestand en
// herstart de app.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { listGames, normalizeCode, removeGame } from './games.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.DATA_DIR || path.join(root, 'data');
const FILE = path.join(DIR, 'admin.json');
const COOKIE = 'hitster_admin';
const SESSION_MS = 30 * 24 * 3600 * 1000;
const MIN_LENGTH = 8;
const MAX_LENGTH = 200;
const MAX_TRIES = 5;
const LOCK_MS = 60_000;

const derive = promisify(scrypt);
const sha = (t) => createHash('sha256').update(t).digest('hex');
const sessions = new Map(); // hash van het token -> verloopt op
const tries = new Map(); // adres -> { count, until }

function readPassword() {
  let text;
  try {
    text = fs.readFileSync(FILE, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e; // onleesbaar is niet hetzelfde als 'nog niet ingesteld'
  }
  const { salt, hash } = JSON.parse(text);
  return { salt: Buffer.from(salt, 'hex'), hash: Buffer.from(hash, 'hex') };
}

function tokenOf(req) {
  const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})(?:;|$)`));
  return m ? m[1] : null;
}
function loggedIn(req) {
  const token = tokenOf(req);
  const until = token && sessions.get(sha(token));
  return !!until && until > Date.now();
}
function startSession(res) {
  for (const [k, until] of sessions) if (until <= Date.now()) sessions.delete(k);
  const token = randomBytes(32).toString('hex');
  sessions.set(sha(token), Date.now() + SESSION_MS);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', path: '/api/admin', maxAge: SESSION_MS });
}
const passwordFrom = (req) => (typeof req.body?.password === 'string' && req.body.password.length <= MAX_LENGTH ? req.body.password : '');

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error(`[${req.method} /api/admin${req.path}]`, e.message);
    res.status(500).json({ error: 'Er ging iets mis op de server. Kijk in het venster van de app.' });
  });

export const admin = express.Router();
admin.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

admin.get('/status', wrap(async (req, res) => res.json({ configured: readPassword() !== null, loggedIn: loggedIn(req) })));

admin.post(
  '/setup',
  wrap(async (req, res) => {
    const password = passwordFrom(req);
    if (password.length < MIN_LENGTH) return res.status(400).json({ error: `Kies een wachtwoord van minstens ${MIN_LENGTH} tekens.` });
    const salt = randomBytes(16);
    const hash = await derive(password, salt, 32);
    fs.mkdirSync(DIR, { recursive: true });
    try {
      // 'wx' mislukt als er al een wachtwoord is, ook bij twee verzoeken tegelijk.
      fs.writeFileSync(FILE, JSON.stringify({ salt: salt.toString('hex'), hash: hash.toString('hex') }), { flag: 'wx', mode: 0o600 });
    } catch (e) {
      if (e.code === 'EEXIST') return res.status(409).json({ error: 'Er is al een wachtwoord ingesteld.' });
      throw e;
    }
    startSession(res);
    res.json({ ok: true });
  }),
);

admin.post(
  '/login',
  wrap(async (req, res) => {
    const who = req.socket.remoteAddress || '';
    const now = Date.now();
    for (const [k, t] of tries) if (t.until <= now) tries.delete(k);
    const t = tries.get(who) || { count: 0, until: 0 };
    if (t.count >= MAX_TRIES) return res.status(429).json({ error: 'Te vaak geprobeerd. Wacht een minuut en probeer het opnieuw.' });
    // Vooraf tellen, zodat veel verzoeken tegelijk de grens niet omzeilen.
    tries.set(who, { count: t.count + 1, until: now + LOCK_MS });
    const stored = readPassword();
    if (!stored) return res.status(409).json({ error: 'Er is nog geen wachtwoord ingesteld.' });
    const hash = await derive(passwordFrom(req), stored.salt, stored.hash.length);
    if (!timingSafeEqual(hash, stored.hash)) return res.status(401).json({ error: 'Dit wachtwoord klopt niet.' });
    tries.delete(who);
    startSession(res);
    res.json({ ok: true });
  }),
);

// Alles hieronder alleen na aanmelden.
admin.use((req, res, next) => (loggedIn(req) ? next() : res.status(401).json({ error: 'Meld je eerst aan.' })));

admin.post('/logout', (req, res) => {
  sessions.delete(sha(tokenOf(req)));
  res.clearCookie(COOKIE, { path: '/api/admin' });
  res.json({ ok: true });
});

admin.get('/games', (_req, res) => res.json({ games: listGames() }));

/** Ruimt de opgegeven spellen op; spellen met een verbonden toestel blijven staan. */
admin.post(
  '/games/remove',
  wrap(async (req, res) => {
    const codes = Array.isArray(req.body?.codes) ? req.body.codes.map(normalizeCode).filter(Boolean) : [];
    const removed = codes.filter((c) => removeGame(c));
    res.json({ removed, games: listGames() });
  }),
);
