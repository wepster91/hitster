// Spelregels van Top 2000, zonder DOM of React (getest in test/top.test.js).
// Iedereen antwoordt op zijn eigen telefoon, ook wie de muziek speelt: de app kijkt na.
import { loadDeck, newDeck, saveDeck, shuffle } from './deck.js';
import { isFree, nextSeat, takeSeat } from './seats.js';

export const TOP_SKU = 'top2000';
export const TOP_SECONDS = 60;
export const MIN_TOP = 2;
export const FIELDS = { a: 'Artiest', t: 'Titel', d: 'Decennium', h: 'Top 100' };
export const TOP_DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

const cleanRound = { phase: 'ask', revealed: false, startedAt: null, guesses: {}, marks: {}, fact: null, votes: {}, points: {} };

export function createTop({ goal, names, deck, turn = 0, id = Math.random().toString(36).slice(2, 8) }) {
  return {
    sku: TOP_SKU,
    mode: 'top',
    goal,
    id,
    lead: true,
    players: names.map((name, i) => ({ name: name.trim() || `Speler ${i + 1}`, score: 0 })),
    turn, // speelt de muziek en bedient de ronde
    deck,
    round: 1,
    ...cleanRound, // ask -> check -> fact -> result
    double: false,
    winner: null,
    dealt: true,
    slot: null,
    tries: [],
    undo: null,
  };
}

/** Stapel met ongeveer een derde uit de Top 100, anders is het antwoord op die vraag bijna altijd nee. */
export function topDeck(numbers, rnd = Math.random) {
  const part = (key, list, used) => {
    let d = loadDeck(key, list);
    if (d.pos + used > d.order.length) d = newDeck(list);
    saveDeck(key, { ...d, pos: Math.min(d.pos + used, d.order.length) }); // volgende keer andere nummers
    return [...d.order.slice(d.pos), ...d.order.slice(0, d.pos)];
  };
  const high = part('top2000-hoog', numbers.filter((n) => Number(n) <= 100), 7);
  const rest = part('top2000-rest', numbers.filter((n) => Number(n) > 100), 13);
  const order = [];
  while (order.length < 100 && (high.length || rest.length)) order.push((rest.length && (!high.length || rnd() > 0.35) ? rest : high).shift());
  return { order, pos: 0 };
}

/** Kenmerk van de vraag die nu open staat. */
export const topRound = (g) => `${g.id}:${g.round}:${g.deck.order[g.deck.pos]}:${g.phase}`;
export const topPlayers = (g) => g.players.flatMap((p, i) => (isFree(p) ? [] : [i]));
export const enoughTop = (g) => topPlayers(g).length >= MIN_TOP;
const nextSong = ({ order, pos }) => (pos + 1 < order.length ? { order, pos: pos + 1 } : { order: shuffle(order), pos: 0 });
const inPhase = (g, phase) => g.mode === 'top' && g.winner === null && g.phase === phase;

export const joinTop = (g, name, seat = null) => takeSeat(g, name, seat, (s) => [s, {}]);
export const startTop = (g) => (inPhase(g, 'ask') && !g.startedAt && enoughTop(g) ? { ...g, startedAt: Date.now() } : g);
export const otherTopSong = (g) => (inPhase(g, 'ask') ? { ...g, ...cleanRound, deck: nextSong(g.deck), undo: null } : g);
/** Wie de ronde bedient reageert niet: de volgende neemt het over, de ronde loopt gewoon door. */
export const skipTop = (g) => (g.winner === null ? { ...g, turn: nextSeat(g) } : g);

// ---------- nakijken ----------
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/&/g, ' and ');
const squash = (s) => s.replace(/\b(the|and|en|de|het|een|a)\b/g, '').replace(/[^a-z0-9]/g, '') || s.replace(/[^a-z0-9]/g, '');

/** Aantal letters verschil, met een grens zodat het snel klaar is. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const close = (x, y) => x === y || (y.length >= 5 && distance(x, y) <= (y.length >= 10 ? 2 : 1));

/** Klopt een getypte titel of artiest? Een tikfoutje mag. */
export function looksRight(key, value, song) {
  const given = squash(plain(value || ''));
  if (!given) return false;
  const full = plain(key === 'a' ? song.artist : song.name);
  const options = key === 'a' ? [full, ...full.split(/\s*(?:,|\band\b|\bft\b\.?|\bfeat\b\.?|\bx\b)\s*/)] : [full, full.replace(/\s*[([].*?[)\]]/g, ''), ...[...full.matchAll(/\(([^)]{5,})\)/g)].map((m) => m[1])];
  return options.map(squash).filter(Boolean).some((o) => close(given, o));
}

/** Ingevulde antwoorden in deze ronde: speler -> { a, t, d, h }. */
export function topGuesses(g, sent = {}) {
  if (g.phase !== 'ask') return g.guesses;
  const round = topRound(g);
  const out = {};
  for (const i of topPlayers(g)) {
    if (sent[i]?.round !== round) continue;
    try {
      const v = JSON.parse(sent[i].value);
      out[i] = { a: String(v.a || '').slice(0, 80), t: String(v.t || '').slice(0, 80), d: TOP_DECADES.includes(v.d) ? v.d : null, h: typeof v.h === 'boolean' ? v.h : null };
    } catch {
      /* onleesbaar antwoord telt niet */
    }
  }
  return out;
}

export function revealTop(g, sent, song, year, pos) {
  if (!inPhase(g, 'ask')) return g;
  const guesses = topGuesses(g, sent);
  const marks = Object.fromEntries(Object.entries(guesses).map(([i, v]) => [i, { a: looksRight('a', v.a, song), t: looksRight('t', v.t, song), d: v.d === Math.floor(year / 10) * 10, h: v.h !== null && v.h === pos <= 100 }]));
  return { ...g, phase: 'check', revealed: true, guesses, marks };
}

/** Artiest of titel alsnog goed- of afkeuren. */
export function toggleMark(g, i, key) {
  if (!inPhase(g, 'check') || !['a', 't'].includes(key) || !g.guesses[i]?.[key]) return g;
  return { ...g, marks: { ...g.marks, [i]: { ...g.marks[i], [key]: !g.marks[i][key] } } };
}

const worth = (g) => (g.double ? 2 : 1);
export const markPoints = (g, i) => Object.values(g.marks[i] || {}).filter(Boolean).length * worth(g);
const addPoints = (g, points) => ({
  points: Object.fromEntries(topPlayers(g).map((i) => [i, (g.points[i] || 0) + (points[i] || 0)])),
  players: g.players.map((p, i) => (points[i] ? { ...p, score: p.score + points[i] } : p)),
});

/** Punten bijschrijven en door naar waar of niet waar (fact = null: overslaan). */
export function toFact(g, fact) {
  if (!inPhase(g, 'check')) return g;
  const added = addPoints(g, Object.fromEntries(topPlayers(g).map((i) => [i, markPoints(g, i)])));
  return { ...g, ...added, phase: fact ? 'fact' : 'result', revealed: !fact, startedAt: null, fact, undo: { ...g, undo: null } };
}
export const backToCheck = (g) => (inPhase(g, 'fact') && g.undo ? { ...g.undo, turn: g.turn, code: g.code } : g);

export function topVotes(g, sent = {}) {
  if (g.phase !== 'fact') return g.votes;
  const round = topRound(g);
  return Object.fromEntries(topPlayers(g).flatMap((i) => (sent[i]?.round === round && ['ja', 'nee'].includes(sent[i].value) ? [[i, sent[i].value === 'ja']] : [])));
}
export function revealFact(g, sent) {
  if (!inPhase(g, 'fact')) return g;
  const votes = topVotes(g, sent);
  return { ...g, ...addPoints(g, Object.fromEntries(Object.entries(votes).map(([i, v]) => [i, v === g.fact.truth ? worth(g) : 0]))), votes, phase: 'result', revealed: true, undo: null };
}

/** Volgende ronde, of de winnaar. Staan er meer gelijk bovenaan, dan volgt nog een ronde. */
export function nextTop(g) {
  if (!inPhase(g, 'result')) return g;
  const top = Math.max(...g.players.map((p) => p.score));
  const best = g.players.flatMap((p, i) => (p.score === top ? [i] : []));
  const won = g.goal !== null && top >= g.goal && best.length === 1;
  return { ...g, ...cleanRound, deck: nextSong(g.deck), round: g.round + 1, turn: nextSeat(g), undo: null, double: g.goal !== null && top >= g.goal * 0.75, winner: won ? best[0] : null };
}
export const againTop = (g) => (g.winner === null ? g : { ...createTop({ goal: g.goal, names: g.players.map((p) => p.name), deck: nextSong(g.deck), turn: g.turn }), code: g.code });
