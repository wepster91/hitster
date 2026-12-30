// Stand aanpassen door de beheerder, zonder DOM of React (getest in test/edit.test.js).
import { lineOf } from './bingo.js';
import { MAX_TOKENS, insertCard, reopen, scoreOf, usesTimeline } from './game.js';

/** Midden in een kaart kunnen kaarten, kruisjes en de beurt niet veranderen; tokens en punten wel. */
export const inRound = (g) => g.winner === null && (g.revealed || !!g.betting || !!g.placing || !!g.mic || !!g.cat || !!g.startedAt || !!g.open || !!g.out?.length || g.tries.length > 0 || (g.mode === 'beat' && (g.phase !== 'choose' || Object.keys(g.picks).length > 0)));

/** Na een wijziging: heeft iemand nu gewonnen, of juist niet meer? De vorige stand blijft bewaard voor Ongedaan. */
function settle(before, next) {
  const undo = { ...before, undo: null };
  if (next.goal === null) return { ...next, winner: null, undo };
  const bingo = next.mode === 'bingo';
  let there = next.players.flatMap((p, i) => ((bingo ? lineOf(p.crosses) : scoreOf(next, p) >= next.goal) ? [i] : []));
  if (there.includes(before.winner)) return { ...next, winner: before.winner, undo };
  if (bingo && before.duel) there = there.filter((i) => before.duel.includes(i));
  if (bingo) return { ...next, winner: there.length === 1 ? there[0] : null, duel: there.length > 1 ? there : null, undo };
  return { ...next, winner: there[0] ?? null, undo };
}
const withPlayer = (g, i, change) => ({ ...g, players: g.players.map((p, j) => (j === i ? { ...p, ...change } : p)) });

export function setTokens(g, i, n) {
  if (n < 0 || n > MAX_TOKENS || n === g.players[i].tokens) return g;
  return { ...withPlayer(g, i, { tokens: n }), undo: { ...g, undo: null } };
}
export const setScore = (g, i, n) => (n < 0 || !['guess', 'beat', 'near', 'buzz', 'top', 'risk', 'party', 'sound', 'who'].includes(g.mode) ? g : settle(g, withPlayer(g, i, { score: n })));

export function toggleCross(g, i, cell) {
  if (inRound(g) || g.mode !== 'bingo') return g;
  const { crosses } = g.players[i];
  return settle(g, withPlayer(g, i, { crosses: crosses.includes(cell) ? crosses.filter((c) => c !== cell) : [...crosses, cell] }));
}

/** Kaart uit een tijdlijn halen; de laatste blijft altijd liggen. */
export function removeCard(g, i, n) {
  const { timeline } = g.players[i];
  if (inRound(g) || timeline.length < 2 || !timeline.some((c) => c.n === n)) return g;
  return settle(g, { ...withPlayer(g, i, { timeline: timeline.filter((c) => c.n !== n) }), ...(i === g.turn ? { slot: null } : {}) });
}

/** Volgende kaart van de (eigen) stapel erbij, op de juiste plek. cardOf(n) geeft de kaart, of null zonder jaartal. */
export function giveCard(g, i, cardOf) {
  if (inRound(g) || !usesTimeline(g.mode)) return g;
  const era = g.decks && g.players[i].era;
  const current = !era || era === g.players[g.turn].era; // de bovenste kaart van deze stapel is nu in beeld
  const deck = current ? g.deck : g.decks[era];
  const used = new Set(g.players.flatMap((p) => p.timeline.map((c) => c.n)));
  const at = deck.order.findIndex((n, k) => k >= deck.pos + (current ? 1 : 0) && !used.has(n) && cardOf(n));
  if (at < 0) return g;
  const rest = { ...deck, order: deck.order.filter((_, k) => k !== at) };
  const next = withPlayer(g, i, { timeline: insertCard(g.players[i].timeline, cardOf(deck.order[at])) });
  return settle(g, { ...next, ...(current ? { deck: rest } : {}), ...(era ? { decks: { ...g.decks, [era]: rest } } : {}), ...(i === g.turn ? { slot: null } : {}) });
}

/** Iemand anders aan de beurt; ook een nog over te slaan beurt vervalt dan voor die speler. */
export function setTurn(g, i) {
  if (inRound(g) || g.winner !== null || i === g.turn) return g;
  const { skips, ...player } = g.players[i];
  const decks = g.decks && { ...g.decks, [g.players[g.turn].era]: g.deck };
  return {
    ...(g.mode === 'timeline' ? reopen(g) : g),
    players: g.players.map((p, j) => (j === i ? player : p)),
    turn: i,
    slot: null,
    ...(decks ? { decks, deck: decks[g.players[i].era] } : {}),
    undo: { ...g, undo: null },
  };
}
