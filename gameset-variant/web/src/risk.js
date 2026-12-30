// Spelregels van Durf jij? ('risk'): een hoger-dan-je-vorige-kaartspel naar de regels van
// I'm Gonna Risk It. Zonder DOM of React (getest in test/risk.test.js).
import { shuffle } from './deck.js';
import { isFree, takeSeat } from './seats.js';

export const RISK_SKU = 'risk';
export const MIN_RISK = 2;
export const MAX_RISK = 5;
export const ROUNDS = 3;
export const HAND = 16; // kaarten per ronde; na drie rondes blijven er 2 over
export const ALL_CARDS = Array.from({ length: 50 }, (_, i) => 2 * i + 1); // oneven, 1 t/m 99
export const POWERS = { 11: 'turn', 69: 'turn', 19: 'flip', 61: 'flip', 41: 'risk', 51: 'risk', 99: 'triple' };

const worth = (n) => (POWERS[n] === 'triple' ? 3 : 1);
/** Hoogste, dus laatste kaart van deze ronde; 0 als je nog niets hebt. */
export const topOf = (p) => p.pile.at(-1)?.v ?? 0;
/** Waarden waarvoor deze speler de kaart mag pakken; 19 en 61 mogen allebei beide getallen zijn. */
export const valuesFor = (p, n) => (POWERS[n] === 'flip' ? [19, 61] : [n]).filter((v) => v > topOf(p));
export const cardsLeft = (g) => g.deck.order.length - g.deck.pos;
export const riskPlayers = (g) => g.players.flatMap((p, i) => (isFree(p) ? [] : [i]));
export const enoughRisk = (g) => riskPlayers(g).length >= MIN_RISK;

const emptyPlayer = { score: 0, pile: [], won: [] };
const table = { flipped: null, forced: false, choose: false, last: null };

export function createRisk({ names, cards = shuffle(ALL_CARDS), turn = 0, id = Math.random().toString(36).slice(2, 8) }) {
  return {
    sku: RISK_SKU,
    mode: 'risk',
    goal: null,
    id,
    lead: true,
    // pile = kaarten van deze ronde { n: kaart, v: waarde }, won = van eerdere rondes
    players: names.map((name, i) => ({ ...emptyPlayer, name: name.trim() || `Speler ${i + 1}` })),
    turn,
    dir: 1,
    round: 1,
    phase: 'play', // play -> between -> ... -> guess -> (winner)
    deck: { order: cards.slice(0, HAND), pos: 0 },
    rest: cards.slice(HAND),
    piles: [[], [], []], // aflegstapels, bovenste kaart achteraan
    ...table,
    step: 0, // telt elke zet, zodat dubbel tikken niet dubbel telt
    guesses: {},
    winner: null,
    dealt: true,
    revealed: false,
    slot: null,
    tries: [],
    undo: null,
  };
}

export const joinRisk = (g, name, seat = null) => {
  if (seat === null && g.players.length >= MAX_RISK) throw new Error(`Er doen al ${MAX_RISK} spelers mee`);
  return takeSeat(g, name, seat, (s) => [s, { ...emptyPlayer }]);
};

const playing = (g) => g.winner === null && g.phase === 'play' && enoughRisk(g);
const step = (g) => ({ ...g, step: g.step + 1 });

function nextPlayer(g) {
  const n = g.players.length;
  for (let k = 1; k < n; k++) {
    const i = (((g.turn + g.dir * k) % n) + n) % n;
    if (!isFree(g.players[i])) return i;
  }
  return g.turn;
}

/** Beurt klaar: volgende speler, of einde van de ronde als de stapel op is. */
function endTurn(g) {
  const next = { ...g, flipped: null, forced: false, choose: false };
  if (cardsLeft(next) > 0) return { ...next, turn: nextPlayer(next) };
  if (g.round < ROUNDS) return { ...next, phase: 'between', turn: starter(next) };
  return { ...next, phase: 'guess' };
}

/** Wie de minste kaarten pakte begint de volgende ronde; bij gelijk wie de laagste kaart heeft. */
export function starter(g) {
  const low = (p) => Math.min(100, ...p.pile.map((c) => c.v));
  return [...riskPlayers(g)].sort((a, b) => g.players[a].pile.length - g.players[b].pile.length || low(g.players[a]) - low(g.players[b]) || a - b)[0];
}

/** Kaart op de eigen stapel; de kracht werkt meteen. */
function add(g, n, v, how) {
  const players = g.players.map((p, i) => (i === g.turn ? { ...p, score: p.score + worth(n), pile: [...p.pile, { n, v }] } : p));
  const next = { ...g, players, dir: POWERS[n] === 'turn' ? -g.dir : g.dir, last: { player: g.turn, how, n, v } };
  // Risico: ook de bovenste kaart van de stapel is voor jou, wat het ook is.
  if (POWERS[n] === 'risk' && cardsLeft(next) > 0) return { ...next, flipped: null, choose: false, forced: true };
  return endTurn(next);
}

/** Bovenste kaart omdraaien. */
export function flip(g) {
  if (!playing(g) || g.flipped !== null) return g;
  const n = g.deck.order[g.deck.pos];
  const next = step({ ...g, deck: { ...g.deck, pos: g.deck.pos + 1 }, flipped: n });
  if (!g.forced) return next;
  return POWERS[n] === 'flip' ? { ...next, choose: true } : add(next, n, n, 'forced');
}

/** De omgedraaide kaart houden; v is alleen nodig bij 19 en 61. */
export function keep(g, v = g.flipped) {
  if (!playing(g) || g.flipped === null) return g;
  const allowed = g.forced ? [19, 61] : valuesFor(g.players[g.turn], g.flipped);
  if (!allowed.includes(v)) return g;
  return add(step(g), g.flipped, v, g.forced ? 'forced' : 'keep');
}

/** Op welke aflegstapels mag het? Lege plekken gaan voor. */
export function discardSpots(g) {
  const empty = g.piles.flatMap((p, i) => (p.length ? [] : [i]));
  return empty.length ? empty : [0, 1, 2];
}
export function discard(g, i) {
  if (!playing(g) || g.flipped === null || g.forced || !discardSpots(g).includes(i)) return g;
  return endTurn({ ...step(g), piles: g.piles.map((p, k) => (k === i ? [...p, g.flipped] : p)), last: { player: g.turn, how: 'discard', n: g.flipped } });
}

/** Bovenste kaart van een aflegstapel pakken. */
export function take(g, i, v) {
  const n = g.piles[i]?.at(-1);
  if (!playing(g) || g.flipped !== null || g.forced || n === undefined) return g;
  const allowed = valuesFor(g.players[g.turn], n);
  const value = v ?? (allowed.length === 1 ? allowed[0] : n);
  if (!allowed.includes(value)) return g;
  return add({ ...step(g), piles: g.piles.map((p, k) => (k === i ? p.slice(0, -1) : p)) }, n, value, 'take');
}

/** Volgende ronde: nieuwe stapel, iedereen begint weer laag. Aflegstapels blijven liggen. */
export function nextRisk(g) {
  if (g.winner !== null || g.phase !== 'between') return g;
  return {
    ...step(g),
    ...table,
    phase: 'play',
    round: g.round + 1,
    dir: 1,
    deck: { order: g.rest.slice(0, HAND), pos: 0 },
    rest: g.rest.slice(HAND),
    players: g.players.map((p) => ({ ...p, won: [...p.won, ...p.pile], pile: [] })),
  };
}

// ---------- raden aan het eind ----------
const total = (p) => p.won.length + p.pile.length;
/** Wie de minste kaarten heeft, mag de twee overgebleven kaarten raden. */
export function guessers(g) {
  const all = riskPlayers(g);
  const min = Math.min(...all.map((i) => total(g.players[i])));
  return all.filter((i) => total(g.players[i]) === min);
}
export const validGuess = (n) => Number.isInteger(n) && n % 2 === 1 && n >= 1 && n <= 99;
export const goodGuesses = (g, i) => [...new Set(g.guesses[i] || [])].filter((n) => g.rest.includes(n));

/** list = maximaal twee getallen; leeg = niet raden. Als iedereen geweest is, volgt de uitslag. */
export function guess(g, i, list) {
  if (g.winner !== null || g.phase !== 'guess' || i in g.guesses || !guessers(g).includes(i)) return g;
  const next = { ...step(g), guesses: { ...g.guesses, [i]: [...new Set(list)].filter(validGuess).slice(0, 2) } };
  return guessers(g).every((k) => k in next.guesses) ? finish(next) : next;
}

function finish(g) {
  const players = g.players.map((p, i) => {
    const good = goodGuesses(g, i);
    return { ...p, score: p.score + good.reduce((s, n) => s + worth(n), 0), won: [...p.won, ...p.pile, ...good.map((n) => ({ n, v: n }))], pile: [] };
  });
  const high = (p) => p.won.map((c) => c.v).sort((a, b) => b - a);
  // Meeste punten; bij gelijk de hoogste kaart, dan de op een na hoogste.
  const order = riskPlayers(g).sort((a, b) => {
    const [x, y] = [players[a], players[b]];
    if (x.score !== y.score) return y.score - x.score;
    const [hx, hy] = [high(x), high(y)];
    for (let k = 0; k < Math.max(hx.length, hy.length); k++) if ((hx[k] ?? 0) !== (hy[k] ?? 0)) return (hy[k] ?? 0) - (hx[k] ?? 0);
    return a - b;
  });
  return { ...g, players, winner: order[0] };
}

/** Iemand reageert niet: de app speelt zo neutraal mogelijk door. */
export function skipRisk(g) {
  if (g.winner !== null) return g;
  if (g.phase === 'between') return nextRisk(g);
  if (g.phase === 'guess') return guessers(g).filter((i) => !(i in g.guesses)).reduce((s, i) => guess(s, i, []), g);
  if (g.forced) return g.flipped === null ? flip(g) : keep(g, 61);
  if (g.flipped === null) return cardsLeft(g) ? { ...step(g), turn: nextPlayer(g), last: { player: g.turn, how: 'skip' } } : g;
  return discard(g, discardSpots(g)[0]);
}

export const againRisk = (g) => (g.winner === null ? g : { ...createRisk({ names: g.players.map((p) => p.name), turn: riskPlayers(g)[(riskPlayers(g).indexOf(g.winner) + 1) % riskPlayers(g).length] }), code: g.code });
