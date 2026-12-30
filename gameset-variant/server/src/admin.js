// Beheer (/admin): wachtwoord, aanmelden en spellen opruimen.
// Het wachtwoord wordt bij het eerste bezoek gekozen en alleen versleuteld
// (scrypt) bewaard in data/admin.json. Vergeten? Verwijder dat bestand en
// herstart de app. Om te kiezen is een eenmalige code nodig die alleen op de
// server zelf te zien is, zodat een vreemde je niet voor kan zijn.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { allow, tooMany } from './limit.js';
import { listGames, normalizeCode, removeGame } from './games.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.DATA_DIR || path.join(root, 'data');
const FILE = path.join(DIR, 'admin.json');
const CODE_FILE = path.join(DIR, 'admin-code.txt');
const SESSION_FILE = path.join(DIR, 'admin-sessions.json');
const COOKIE = 'hitster_admin';
const SESSION_MS = 30 * 24 * 3600 * 1000;
const MIN_LENGTH = 8;
const MAX_LENGTH = 200;
const MAX_TRIES = 5;
const LOCK_MS = 60_000;

const derive = promisify(scrypt);
const sha = (t) => createHash('sha256').update(t).digest('hex');
// hash van het token -> verloopt op; bewaard, zodat je na een herstart aangemeld blijft
const sessions = new Map();
try {
  for (const [k, until] of JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'))) if (until > Date.now()) sessions.set(k, until);
} catch {
  /* nog niemand aangemeld */
}
function saveSessions() {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(SESSION_FILE, JSON.stringify([...sessions]), { mode: 0o600 });
  } catch (e) {
    console.error('Aanmelding bewaren mislukt:', e.message);
  }
}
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

/** Eenmalige code om het eerste wachtwoord te kiezen; null als er al een wachtwoord is. */
export function setupCode() {
  if (readPassword()) return null;
  try {
    const code = fs.readFileSync(CODE_FILE, 'utf8').trim();
    if (/^\d{8}$/.test(code)) return code;
  } catch {
    /* nog geen code */
  }
  const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(CODE_FILE, `${code}\n`, { mode: 0o600 });
  return code;
}

function tokenOf(req) {
  const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})(?:;|$)`));
  return m ? m[1] : null;
}
export function loggedIn(req) {
  const token = tokenOf(req);
  const until = token && sessions.get(sha(token));
  return !!until && until > Date.now();
}
function startSession(res) {
  for (const [k, until] of sessions) if (until <= Date.now()) sessions.delete(k);
  const token = randomBytes(32).toString('hex');
  sessions.set(sha(token), Date.now() + SESSION_MS);
  saveSessions();
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', path: '/api', maxAge: SESSION_MS });
}
/** Middleware: alleen verder als je bent aangemeld. */
export const requireAdmin = (req, res, next) => (loggedIn(req) ? next() : res.status(401).json({ error: 'Meld je eerst aan op /admin.' }));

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
    const code = setupCode();
    if (!code) return res.status(409).json({ error: 'Er is al een wachtwoord ingesteld.' });
    if (!allow('setup', req, MAX_TRIES, LOCK_MS)) return tooMany(res);
    if (sha(String(req.body?.code ?? '').trim()) !== sha(code)) return res.status(403).json({ error: 'De eenmalige code klopt niet.' });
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
    fs.rmSync(CODE_FILE, { force: true });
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
admin.use(requireAdmin);

admin.post('/logout', (req, res) => {
  sessions.delete(sha(tokenOf(req)));
  saveSessions();
  res.clearCookie(COOKIE, { path: '/api' });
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
