// Spelregels van Wat hoor je? ('sound'): raad het geluid, met steeds een langer fragment en een hint.
// Zonder DOM of React (getest in test/sound.test.js). Iedereen speelt op zijn eigen telefoon; wie aan
// de beurt is, leidt de ronde, kent het antwoord en kijkt de antwoorden na.
import { shuffle } from './deck.js';
import { isFree, nextSeat, takeSeat } from './seats.js';
import { SOUNDS } from './soundcards.js';

export const SOUND_SKU = 'sound';
export const SOUND_COUNT = SOUNDS.length * 2;
export const MIN_SOUND = 2;
export const PASS = '-'; // 'geen idee'
/** Per stap: hoeveel seconden je hoort (null = alles), hoeveel hints en hoeveel punten. */
export const LEVELS = [
  { secs: 1, hints: 0, points: 4 },
  { secs: 2.5, hints: 0, points: 3 },
  { secs: null, hints: 1, points: 2 },
  { secs: null, hints: 2, points: 1 },
];

/** Met de thuiseditie van Het Geluid: het hele geluid op hun eigen pagina, daarna hints van de spelleider. */
export const BOX_LEVELS = [
  { secs: null, hints: 0, points: 3 },
  { secs: null, hints: 1, points: 2 },
  { secs: null, hints: 2, points: 1 },
];
export const BOX_COUNT = 200; // nummers 1 t/m 200, net als op de kaartjes
export const levelsOf = (g) => (g.box ? BOX_LEVELS : LEVELS);

/** Eigen lijst als tekst, één kaartje per regel: nummer | antwoord | hint 1 | hint 2. */
export const boxText = (cards) => Object.entries(cards).map(([n, c]) => [n, c.answer, ...c.hints].join(' | ')).join('\n');
/** En terug; geeft ook de regels die niet kloppen. */
export function parseBox(text) {
  const cards = {};
  const bad = [];
  text.split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    const [, nr, rest] = line.match(/^\s*#?(\d{1,3})\s*[.:;,)-]?\s*\|?\s*(.*)$/) || [];
    const [answer = '', ...hints] = (rest || '').split(/\s*[|\t]\s*/).map((s) => s.trim());
    if (!nr || nr < 1 || nr > BOX_COUNT || !(answer || hints.some(Boolean)) || cards[Number(nr)]) bad.push(i + 1);
    else cards[Number(nr)] = { answer, hints: hints.slice(0, 2) };
  });
  return { cards, bad };
}

/** Volgorde: eerst van elke soort één opname, met de eigen geluiden ertussen; dan pas de tweede opnames. */
export function soundOrder(library, own = 0, rnd = shuffle) {
  const seen = new Set();
  const [first, second] = [[], []];
  for (const n of library) (seen.has(n >> 1) ? second : (seen.add(n >> 1), first)).push(n);
  const mine = rnd(Array.from({ length: own }, (_, i) => SOUND_COUNT + i));
  return [...first.flatMap((n) => (mine.length ? [mine.pop(), n] : [n])), ...mine, ...second];
}

/** Hints voor een eigen geluid waar geen hint bij is ingevuld. */
function letterHints(answer) {
  const words = answer.replace(/^(de|het|een) /i, '').split(/\s+/);
  const last = words.at(-1);
  return [`Het antwoord heeft ${words.length === 1 ? 'één woord' : `${words.length} woorden`}. Het laatste woord heeft ${last.length} letters.`, `Dat laatste woord begint met ${last.slice(0, 2).toUpperCase()}.`];
}

/** Gegevens van een geluid. Nummers vanaf SOUND_COUNT zijn eigen opnames, die reizen mee in de spelstand. */
export function soundOf(g, n = g.deck.order[g.deck.pos]) {
  // Geluid en antwoord staan op de pagina van de thuiseditie; het antwoord is hier alleen bekend als de spelleider het typt.
  if (g.box) return { nr: n, link: `https://hetgeluidthuiseditie.com/qr/${n}`, answer: g.answer, ok: keywords(g.answer), hints: g.told };
  if (n >= SOUND_COUNT) {
    const { id, answer, hints } = g.own[n - SOUND_COUNT];
    return { url: `/api/sounds/${id}.wav`, answer, ok: keywords(answer), hints: [...hints, ...letterHints(answer).slice(hints.length)] };
  }
  const [answer, ok, hints] = SOUNDS[n >> 1];
  return { url: `/geluiden/${n}.mp3`, answer, ok, hints, n };
}

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const SMALL = new Set(['een', 'het', 'van', 'voor', 'met', 'aan', 'uit', 'die', 'dat', 'iemand', 'naar', 'door', 'over', 'openen', 'maken', 'doen']);
export const keywords = (answer = '') => plain(answer).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !SMALL.has(w));
/** Voorstel bij het nakijken; de spelleider beslist. */
export const looksRight = (sound, text) => text !== PASS && sound.ok.some((w) => plain(text).includes(plain(w)));

const clean = { level: 0, phase: 'ask', revealed: false, plays: 0, given: {}, tried: [], points: {} };

/** Begin van een vraag. Bij de thuiseditie start het geluid buiten de app, dus daar mag je meteen antwoorden. */
const fresh = (g) => ({ ...clean, plays: g.box ? 1 : 0, answer: '', told: [] });

export function createSound({ names, goal = 15, order, own = [], box = false, turn = 0, id = Math.random().toString(36).slice(2, 8) }) {
  return {
    sku: SOUND_SKU,
    mode: 'sound',
    goal,
    id,
    lead: true,
    players: names.map((name, i) => ({ name: name.trim() || `Speler ${i + 1}`, score: 0 })),
    turn, // leidt de ronde en raadt zelf niet mee
    box, // speelt met de thuiseditie van Het Geluid
    own, // eigen opnames: { id, answer, hints }
    deck: { order, pos: 0 },
    round: 1,
    ...fresh({ box }), // ask -> check -> ask (volgende hint) of result
    speaker: false, // speelt het geluid op het grote scherm?
    winner: null,
    dealt: true,
    slot: null,
    tries: [],
    undo: null,
  };
}

export const soundRound = (g) => `${g.id}:${g.round}:${g.deck.pos}:${g.level}`;
export const guessers = (g) => g.players.flatMap((p, i) => (isFree(p) || i === g.turn ? [] : [i]));
export const enoughForSound = (g) => g.players.filter((p) => !isFree(p)).length >= MIN_SOUND;
export const joinSound = (g, name, seat = null) => takeSeat(g, name, seat, (s) => [s, {}]);
export const hintsOf = (g) => soundOf(g).hints.slice(0, levelsOf(g)[g.level].hints);

const asking = (g) => g.winner === null && g.phase === 'ask';
const step = ({ order, pos }) => (pos + 1 < order.length ? { order, pos: pos + 1 } : { order: shuffle(order), pos: 0 });

/** Antwoorden bij deze stap: speler -> tekst. */
export function answersOf(g, sent = {}) {
  if (g.phase !== 'ask') return g.given;
  const round = soundRound(g);
  return Object.fromEntries(guessers(g).flatMap((i) => (sent[i]?.round === round ? [[i, sent[i].value]] : [])));
}

/** Het geluid (nog eens) laten horen. Pas na de eerste keer mag er geantwoord worden. */
export const played = (g) => (asking(g) && enoughForSound(g) ? { ...g, plays: g.plays + 1 } : g);
/** Antwoorden vastzetten om na te kijken. */
export const checkSound = (g, sent, answer = g.answer) => (asking(g) && g.plays ? { ...g, phase: 'check', given: answersOf(g, sent), answer: answer.trim() } : g);

/** Oordeel van de spelleider: right = spelers die het goed hebben. Niemand? Dan een langer stuk of een hint. */
export function judgeSound(old, right, { answer = old.answer, hint = '' } = {}) {
  if (old.winner !== null || old.phase !== 'check') return old;
  const g = { ...old, answer: answer.trim() };
  const levels = levelsOf(g);
  const good = right.filter((i) => g.given[i] && g.given[i] !== PASS);
  if (good.length) {
    const points = Object.fromEntries(good.map((i) => [i, levels[g.level].points]));
    return { ...g, phase: 'result', revealed: true, points, players: g.players.map((p, i) => (points[i] ? { ...p, score: p.score + points[i] } : p)) };
  }
  const known = new Set(g.tried.map(plain));
  const tried = [...g.tried];
  for (const t of Object.values(g.given)) {
    if (t === PASS || known.has(plain(t))) continue;
    known.add(plain(t));
    tried.push(t);
  }
  // Zelf getypte hint, of anders iets over de letters als het antwoord bekend is.
  const told = g.box ? [...g.told, hint.trim() || (g.answer ? letterHints(g.answer)[g.level] : '') || 'De spelleider vertelt de hint.'] : [];
  if (g.level + 1 >= levels.length) return { ...g, phase: 'result', revealed: true, tried, points: {} };
  return { ...g, phase: 'ask', level: g.level + 1, told, given: {}, tried: tried.slice(-15) };
}

/** Volgende ronde, of een winnaar als er precies één bovenaan staat met genoeg punten. */
export function nextSound(g) {
  if (g.winner !== null || g.phase !== 'result') return g;
  const next = { ...g, ...fresh(g), deck: step(g.deck), round: g.round + 1, turn: nextSeat(g) };
  const top = Math.max(...g.players.map((p) => p.score));
  const best = g.players.flatMap((p, i) => (p.score === top ? [i] : []));
  return g.goal !== null && top >= g.goal && best.length === 1 ? { ...next, winner: best[0] } : next;
}
/** Ander geluid in dezelfde ronde. */
export const otherSound = (g) => (g.winner === null && g.phase !== 'result' ? { ...g, ...fresh(g), deck: step(g.deck) } : g);
/** De spelleider reageert niet: de volgende neemt het over met een nieuw geluid. */
export const skipSound = (g) => (g.phase === 'result' ? nextSound(g) : g.winner === null ? { ...g, ...fresh(g), deck: step(g.deck), round: g.round + 1, turn: nextSeat(g) } : g);
export const againSound = (g) => (g.winner === null ? g : { ...createSound({ names: g.players.map((p) => p.name), goal: g.goal, order: g.deck.order, own: g.own, box: g.box, turn: g.turn }), deck: g.deck, speaker: g.speaker, code: g.code });
