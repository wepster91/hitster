// Spelregels van Dichtste bij het jaar ('near') en Snelste vinger ('buzz'), zonder DOM of
// React (getest in test/quiz.test.js). Iedereen speelt op zijn eigen telefoon; wie aan de
// beurt is, speelt de muziek en bedient de ronde.
import { shuffle } from './deck.js';
import { isFree, nextSeat, takeSeat } from './seats.js';

export const isQuiz = (mode) => mode === 'near' || mode === 'buzz';
/** Spellen die alleen op eigen telefoons gespeeld worden, met een los scorebord. */
export const ownPhones = (mode) => isQuiz(mode) || mode === 'top' || mode === 'risk' || mode === 'party' || mode === 'sound' || mode === 'who';
/** Minimaal aantal spelers: bij Snelste vinger doet de quizmaster zelf niet mee. */
export const MIN_QUIZ = { near: 2, buzz: 3 };

const cleanRound = { phase: 'ask', revealed: false, startedAt: null, open: false, out: [], guesses: {}, points: {}, solver: null };

export function createQuiz({ sku, mode, goal, names, deck, turn = 0, id = Math.random().toString(36).slice(2, 8) }) {
  return {
    sku,
    mode,
    goal,
    id, // houdt antwoorden van een vorig spel met dezelfde code uit elkaar
    lead: true,
    players: names.map((name, i) => ({ name: name.trim() || `Speler ${i + 1}`, score: 0 })),
    turn, // speelt de muziek; bij Snelste vinger ook de quizmaster
    deck,
    round: 1,
    ...cleanRound, // ask -> result
    duel: null, // Dichtste bij het jaar: wie de beslissingsronde speelt
    winner: null,
    dealt: true,
    slot: null,
    tries: [],
    undo: null,
  };
}

/** Kenmerk van deze vraag. Na een fout antwoord begint een nieuwe poging, dus dan mag er weer gedrukt worden. */
export const quizRound = (g) => `${g.id}:${g.round}:${g.deck.order[g.deck.pos]}:${g.out.length}`;

/** Wie er deze ronde een antwoord mogen geven. */
export const quizPlayers = (g) => g.players.flatMap((p, i) => (isFree(p) || (g.mode === 'buzz' && i === g.turn) || g.out.includes(i) || (g.duel && !g.duel.includes(i)) ? [] : [i]));
/** Doen er genoeg mensen mee om te beginnen? */
export const enoughPlayers = (g) => g.players.filter((p) => !isFree(p)).length >= MIN_QUIZ[g.mode];

const snapshot = (g) => ({ ...g, undo: null });
const nextSong = ({ order, pos }) => (pos + 1 < order.length ? { order, pos: pos + 1 } : { order: shuffle(order), pos: 0 });
const asking = (g) => g.winner === null && g.phase === 'ask';

export const joinQuiz = (g, name, seat = null) => takeSeat(g, name, seat, (s) => [s, {}]);

/** Ander nummer in dezelfde ronde. */
export const otherQuizSong = (g) => (asking(g) ? { ...g, ...cleanRound, deck: nextSong(g.deck), undo: null } : g);

/** Volgende ronde, of de winnaar als iemand genoeg punten heeft. */
export function nextQuiz(g) {
  if (g.winner !== null || g.phase !== 'result') return g;
  const next = { ...g, ...cleanRound, deck: nextSong(g.deck), round: g.round + 1, turn: nextSeat(g), undo: null };
  if (g.duel) {
    const best = Object.keys(g.points).map(Number);
    return best.length === 1 ? { ...next, duel: null, winner: best[0] } : { ...next, duel: best.length ? best : g.duel };
  }
  if (g.goal === null) return next;
  const top = Math.max(...g.players.map((p) => p.score));
  if (top < g.goal) return next;
  const best = g.players.flatMap((p, i) => (p.score === top ? [i] : []));
  return best.length === 1 ? { ...next, winner: best[0] } : { ...next, duel: best };
}

/** Wie de ronde bedient reageert niet: de volgende neemt het over. */
export const skipLeader = (g) => (g.phase === 'result' ? nextQuiz(g) : asking(g) ? { ...g, ...cleanRound, round: g.round + 1, turn: nextSeat(g), undo: null } : g);

export const againQuiz = (g) => (g.winner === null ? g : { ...createQuiz({ sku: g.sku, mode: g.mode, goal: g.goal, names: g.players.map((p) => p.name), deck: g.deck, turn: g.turn }), code: g.code });

const addPoints = (g, points) => g.players.map((p, i) => (points[i] ? { ...p, score: p.score + points[i] } : p));

// ---------- Dichtste bij het jaar ----------
export const startNear = (g) => (g.mode === 'near' && asking(g) && !g.startedAt ? { ...g, startedAt: Date.now() } : g);

/** Ingevulde jaren in deze ronde: speler -> jaar. */
export function guessesOf(g, sent = {}) {
  if (g.phase !== 'ask') return g.guesses;
  const round = quizRound(g);
  return Object.fromEntries(quizPlayers(g).flatMap((i) => (sent[i]?.round === round && /^\d{4}$/.test(sent[i].value) ? [[i, Number(sent[i].value)]] : [])));
}

/** Punten per speler: iedereen die het dichtst bij zit 1 punt, precies goed 2 punten. */
export function nearPoints(guesses, year) {
  const list = Object.entries(guesses);
  if (!list.length) return {};
  const off = Math.min(...list.map(([, y]) => Math.abs(y - year)));
  return Object.fromEntries(list.filter(([, y]) => Math.abs(y - year) === off).map(([i]) => [i, off ? 1 : 2]));
}

export function revealNear(g, sent, year) {
  if (g.mode !== 'near' || !asking(g) || !Number.isFinite(year)) return g;
  const guesses = guessesOf(g, sent);
  const points = nearPoints(guesses, year);
  // In de beslissingsronde gaat het alleen nog om wie er wint.
  return { ...g, phase: 'result', revealed: true, guesses, points, players: g.duel ? g.players : addPoints(g, points) };
}

// ---------- Snelste vinger ----------
/** De knoppen werken pas als de muziek begint. */
export const openBuzz = (g) => (g.mode === 'buzz' && asking(g) && !g.open && enoughPlayers(g) ? { ...g, open: true } : g);

/** Wie er het eerst drukte, of null. De server neemt per poging maar één druk aan. */
export function buzzedBy(g, sent = {}) {
  if (g.mode !== 'buzz' || !asking(g) || !g.open) return null;
  const round = quizRound(g);
  return quizPlayers(g).find((i) => sent[i]?.round === round) ?? null;
}

/** Oordeel van de quizmaster: 0 = fout, 1 = titel of artiest, 2 = allebei. */
export function judgeBuzz(g, i, points) {
  if (g.mode !== 'buzz' || !asking(g) || !quizPlayers(g).includes(i)) return g;
  const undo = snapshot(g);
  if (points) return { ...g, phase: 'result', revealed: true, solver: i, points: { [i]: points }, players: addPoints(g, { [i]: points }), undo };
  const next = { ...g, out: [...g.out, i], players: g.players.map((p, k) => (k === i ? { ...p, score: Math.max(0, p.score - 1) } : p)), undo };
  return quizPlayers(next).length ? next : { ...next, phase: 'result', revealed: true };
}

/** Niemand weet het: antwoord tonen zonder punten. */
export const giveUp = (g) => (g.mode === 'buzz' && asking(g) ? { ...g, phase: 'result', revealed: true, undo: snapshot(g) } : g);
/** Verkeerd getikt door de quizmaster. */
export const undoQuiz = (g) => (g.undo && g.winner === null ? { ...g.undo, code: g.code } : g);
