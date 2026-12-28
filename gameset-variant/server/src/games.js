// Lopende spellen, gedeeld tussen toestellen met een code van vier letters.
// Elk spel heeft een revisienummer: wie op een oude versie voortbouwt, krijgt
// de nieuwste terug in plaats van die te overschrijven.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(process.env.DATA_DIR || path.join(root, 'data'), 'games');
const LETTERS = 'BCDFGHJKMNPQRSTVWXZ'; // geen klinkers of letters die op elkaar lijken
const CODE = /^[BCDFGHJKMNPQRSTVWXZ]{4}$/;
const MAX_AGE = 30 * 24 * 3600 * 1000;
const MAX_BYTES = 300_000;
const MAX_GAMES = 2000;

const games = new Map(); // code -> { code, rev, updated, state }
const listeners = new Map(); // code -> Set<{ client, send }>

export const normalizeCode = (c) => {
  const code = String(c || '').trim().toUpperCase();
  return CODE.test(code) ? code : null;
};
const file = (code) => path.join(DIR, `${code}.json`);

/** Zit de opslag vol met spellen? */
export function gamesFull() {
  cleanUp();
  try {
    return fs.readdirSync(DIR).length >= MAX_GAMES;
  } catch {
    return false;
  }
}

function cleanUp() {
  let names = [];
  try {
    names = fs.readdirSync(DIR);
  } catch {
    return; // nog geen spellen
  }
  for (const n of names) {
    const code = normalizeCode(n.replace(/\.json$/, ''));
    if (!code || `${code}.json` !== n) continue;
    try {
      if (Date.now() - fs.statSync(file(code)).mtimeMs > MAX_AGE) {
        fs.unlinkSync(file(code));
        games.delete(code);
      }
    } catch {
      /* volgende keer weer */
    }
  }
}

export function getGame(code) {
  if (!games.has(code)) {
    try {
      games.set(code, JSON.parse(fs.readFileSync(file(code), 'utf8')));
    } catch {
      return null;
    }
  }
  return games.get(code);
}

function validState(s) {
  return !!s && typeof s === 'object' && typeof s.sku === 'string' && typeof s.mode === 'string' && Array.isArray(s.players) && s.players.length > 0 && Array.isArray(s.deck?.order) && JSON.stringify(s).length <= MAX_BYTES;
}

function store(code, rev, state, client) {
  return keep(code, { code, rev, updated: Date.now(), state: { ...state, code }, answers: games.get(code)?.answers || {} }, client);
}

/** Bewaren en doorsturen naar alle andere toestellen. */
function keep(code, game, client) {
  games.set(code, game);
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(`${file(code)}.tmp`, JSON.stringify(game));
    fs.renameSync(`${file(code)}.tmp`, file(code));
  } catch (e) {
    console.error('Spel opslaan mislukt:', e.message);
  }
  for (const l of listeners.get(code) || []) if (l.client !== client) l.send(game);
  return game;
}

export function createSharedGame(state) {
  if (!validState(state)) return null;
  cleanUp();
  let code;
  do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
  while (getGame(code));
  return store(code, 1, state);
}

/** @returns {{ status: 200|400|409, game?: object }} */
export function updateSharedGame(code, rev, state, client) {
  if (!validState(state)) return { status: 400 };
  const current = getGame(code);
  if (current && current.rev !== rev) return { status: 409, game: current };
  // Bestaat het niet meer (opgeruimd), dan leeft het hiermee weer op.
  return { status: 200, game: store(code, (Number(rev) || 0) + 1, state, client) };
}

/**
 * Bingo en Match my Beat: antwoord van een speler vanaf zijn eigen telefoon. Staat naast de spelstand en
 * verandert het revisienummer niet, zodat antwoorden en de spelleider elkaar niet storen.
 */
export function addAnswer(code, { player, round, value } = {}) {
  const game = getGame(code);
  if (!game) return 404;
  const { mode, cat, revealed, players, winner } = game.state;
  if (!Number.isInteger(player) || player < 0 || player >= players.length || typeof round !== 'string' || round.length > 60 || typeof value !== 'string' || !value.trim() || value.length > 80) return 400;
  const open = mode === 'bingo' ? !!cat && !revealed : mode === 'beat' && !revealed && (winner ?? null) === null;
  if (!open) return 409;
  keep(code, { ...game, updated: Date.now(), answers: { ...game.answers, [player]: { round, value: value.trim() } } });
  return 200;
}

/** Overzicht van alle bewaarde spellen voor /admin, laatst gewijzigde eerst. */
export function listGames() {
  cleanUp();
  const codes = new Set(games.keys());
  try {
    for (const n of fs.readdirSync(DIR)) if (n.endsWith('.json') && CODE.test(n.slice(0, -5))) codes.add(n.slice(0, -5));
  } catch {
    /* nog geen spellen */
  }
  const list = [];
  for (const code of codes) {
    const game = getGame(code);
    if (!validState(game?.state)) continue;
    const { sku, mode, goal, players, winner } = game.state;
    list.push({
      code,
      sku,
      mode,
      goal: goal ?? null,
      winner: winner ?? null,
      players: players.map((p) => ({
        name: String(p?.name ?? ''),
        era: p?.era ?? null,
        score: (mode === 'guess' || mode === 'beat' ? p?.score : mode === 'bingo' ? p?.crosses?.length : p?.timeline?.length) || 0,
      })),
      devices: new Set([...(listeners.get(code) || [])].map((l) => l.client)).size,
      age: Math.max(0, Date.now() - game.updated),
    });
  }
  return list.sort((a, b) => a.age - b.age);
}

/** Verwijdert een spel, behalve als er nog een toestel mee verbonden is. */
export function removeGame(code) {
  if (listeners.get(code)?.size || !getGame(code)) return false;
  fs.rmSync(file(code), { force: true });
  games.delete(code);
  return true;
}

/** Meeluisteren; geeft een functie terug om te stoppen. */
export function listen(code, client, send) {
  const entry = { client, send };
  if (!listeners.has(code)) listeners.set(code, new Set());
  listeners.get(code).add(entry);
  return () => {
    const set = listeners.get(code);
    set?.delete(entry);
    if (set && !set.size) listeners.delete(code);
  };
}
