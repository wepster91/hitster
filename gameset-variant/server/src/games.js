// Lopende spellen, gedeeld tussen toestellen met een code van vier letters.
// Elk spel heeft een revisienummer: wie op een oude versie voortbouwt, krijgt
// de nieuwste terug in plaats van die te overschrijven.
import { boxCard, rememberBox } from './box.js';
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
const ended = new Map(); // net beëindigde spellen, zodat een toestel dat even weg was ze niet laat herleven
const ANSWER_MS = 25_000; // Bingo: gelijk aan SECONDS in web/src/bingo.js
const TOP_MS = 60_000; // Top 2000: gelijk aan TOP_SECONDS in web/src/top.js
const GRACE_MS = 1000; // een antwoord dat op tijd is verstuurd, mag nog onderweg zijn
const WON_AGE = 15 * 60 * 1000; // zo lang blijft een gewonnen spel staan nadat iedereen weg is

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
      const age = Date.now() - fs.statSync(file(code)).mtimeMs;
      const won = age > WON_AGE && !listeners.get(code)?.size && (getGame(code)?.state?.winner ?? null) !== null;
      if (age > MAX_AGE || won) {
        fs.unlinkSync(file(code));
        games.delete(code);
  drawings.delete(code);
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
  const before = games.get(code);
  // Bingo: de klok loopt vanaf het moment dat de server het hoort, niet op de klok van een telefoon.
  const clockAt = !state.startedAt ? null : before?.state?.startedAt === state.startedAt && before.clockAt ? before.clockAt : Date.now();
  return keep(code, { code, rev, updated: Date.now(), state: { ...state, code }, answers: before?.answers || {}, clockAt, trusted: !!before?.trusted }, client);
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

/** trusted: gestart door iemand die als beheerder is aangemeld; alleen zo'n spel gebruikt de eigen antwoordenlijst. */
export function createSharedGame(state, trusted = false) {
  if (!validState(state)) return null;
  cleanUp();
  let code;
  do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
  while (getGame(code) || ended.has(code));
  const game = store(code, 1, state);
  return trusted ? keep(code, { ...game, trusted }) : game;
}

/** @returns {{ status: 200|400|409, game?: object }} */
export function updateSharedGame(code, rev, state, client) {
  if (!validState(state)) return { status: 400 };
  if (ended.has(code)) return { status: 409, game: ended.get(code) };
  const current = getGame(code);
  if (current && current.rev !== rev) return { status: 409, game: current };
  // Bestaat het niet meer (opgeruimd), dan leeft het hiermee weer op.
  if (current?.trusted && state.box && state.phase === 'result') rememberBox(state.deck.order[state.deck.pos], state.answer);
  return { status: 200, game: store(code, (Number(rev) || 0) + 1, state, client) };
}

/**
 * Bingo en Match my Beat: antwoord van een speler vanaf zijn eigen telefoon. Staat naast de spelstand en
 * verandert het revisienummer niet, zodat antwoorden en de spelleider elkaar niet storen.
 */
export function addAnswer(code, { player, round, value } = {}) {
  const game = getGame(code);
  if (!game) return 404;
  const { mode, cat, mic, placing, revealed, players, winner, turn, out, phase } = game.state;
  if (!Number.isInteger(player) || player < 0 || player >= players.length || typeof round !== 'string' || round.length > 60 || typeof value !== 'string' || !value.trim() || value.length > (mode === 'top' ? 300 : 80)) return 400;
  const running = !revealed && (winner ?? null) === null;
  const open = mode === 'bingo' ? !!cat && !revealed : mode === 'mic' ? running && !!mic && !placing : mode === 'buzz' ? running && !!game.state.open : mode === 'top' ? running && (phase === 'ask' || phase === 'fact') : mode === 'sound' ? running && phase === 'ask' && game.state.plays > 0 && player !== turn : (mode === 'beat' || mode === 'near') && running;
  if (!open) return 409;
  // Snelste vinger: per poging telt alleen de eerste druk die hier binnenkomt.
  if (mode === 'buzz' && (player === turn || out?.includes(player) || Object.entries(game.answers || {}).some(([i, a]) => a.round === round && Number(i) !== player))) return 409;
  if ((mode === 'bingo' || mode === 'near') && game.clockAt && Date.now() - game.clockAt > ANSWER_MS + GRACE_MS) return 410;
  if (mode === 'top' && phase === 'ask' && game.clockAt && Date.now() - game.clockAt > TOP_MS + 4 * GRACE_MS) return 410; // halve antwoorden worden na de tijd nog vanzelf verstuurd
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
        score: (['guess', 'beat', 'near', 'buzz', 'top', 'risk', 'party', 'sound', 'who'].includes(mode) ? p?.score : mode === 'bingo' ? p?.crosses?.length : p?.timeline?.length) || 0,
      })),
      devices: new Set([...(listeners.get(code) || [])].map((l) => l.client)).size,
      age: Math.max(0, Date.now() - game.updated),
    });
  }
  return list.sort((a, b) => a.age - b.age);
}

/** Beëindigt een spel voor iedereen: alle toestellen krijgen bericht en het wordt verwijderd. */
export function endGame(code) {
  const game = getGame(code);
  if (!game) return ended.has(code);
  const last = { ...game, rev: game.rev + 1, state: { ...game.state, undo: null, ended: true }, answers: {} };
  fs.rmSync(file(code), { force: true });
  games.delete(code);
  drawings.delete(code);
  ended.set(code, last);
  setTimeout(() => ended.delete(code), 24 * 3600 * 1000).unref();
  for (const l of listeners.get(code) || []) l.send(last);
  return true;
}
export const endedGame = (code) => ended.get(code) || null;

/** Gewonnen en iedereen weg: na een kwartier opruimen, tenzij er weer iemand meekijkt. */
function expireWon(code) {
  if ((games.get(code)?.state?.winner ?? null) === null) return;
  setTimeout(() => {
    if ((games.get(code)?.state?.winner ?? null) !== null) removeGame(code);
  }, WON_AGE).unref();
}

/** Verwijdert een spel, behalve als er nog een toestel mee verbonden is. */
export function removeGame(code) {
  if (listeners.get(code)?.size || !getGame(code)) return false;
  fs.rmSync(file(code), { force: true });
  games.delete(code);
  drawings.delete(code);
  return true;
}

// ---------- tekening (Party & Co) ----------
// Alleen in het geheugen: een tekening hoeft een herstart van de server niet te overleven.
const drawings = new Map(); // code -> { round, strokes: [[x, y, x, y, ...], ...], size }
const MAX_DRAWING = 30_000; // getallen per tekening
export const drawingOf = (code) => {
  const d = drawings.get(code);
  return d && getGame(code)?.state?.task?.key === d.round ? { round: d.round, strokes: d.strokes } : null;
};

/** Stukje lijn erbij, of alles wissen; gaat meteen door naar de andere schermen. */
export function addDrawing(code, { player, round, stroke, points, clear } = {}) {
  const state = getGame(code)?.state;
  if (!state) return 404;
  if (state.mode !== 'party' || state.phase !== 'run' || state.task?.cat !== 'draw' || state.turn !== player || state.task.key !== round) return 409;
  let d = drawings.get(code);
  if (!d || d.round !== round || clear) d = { round, strokes: [], size: 0 };
  if (!clear) {
    if (!Number.isInteger(stroke) || stroke < 0 || stroke > d.strokes.length || stroke > 500 || !Array.isArray(points) || !points.length || points.length % 2 || points.length > 2000 || !points.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)) return 400;
    if (d.size + points.length > MAX_DRAWING) return 409;
    (d.strokes[stroke] ??= []).push(...points);
    d.size += points.length;
  }
  drawings.set(code, d);
  for (const l of listeners.get(code) || []) l.emit?.('draw', clear ? { round, clear: true } : { round, stroke, points });
  return 200;
}

/** Eigen antwoord en hints bij het geluid van nu, of niets. */
export function boxOf(code) {
  const game = getGame(code);
  return game?.trusted && game.state.box ? boxCard(game.state.deck.order[game.state.deck.pos]) : null;
}

/** Meeluisteren; geeft een functie terug om te stoppen. emit = losse berichten naast de spelstand. */
export function listen(code, client, send, emit) {
  const entry = { client, send, emit };
  if (!listeners.has(code)) listeners.set(code, new Set());
  listeners.get(code).add(entry);
  return () => {
    const set = listeners.get(code);
    set?.delete(entry);
    if (set && !set.size) {
      listeners.delete(code);
      expireWon(code);
    }
  };
}
